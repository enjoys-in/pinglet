import { __CONFIG__ } from "@/app/config";
import { Logging } from "@/logs";
import { handleAnalyticsEvent } from "../analytics-event.handler";
import { Kafka, logLevel } from "kafkajs";
/**
 * Original Kafka-only consumer, kept for reference and direct use.
 * The consumer process now uses AnalyticsStreamConsumer (transport-agnostic);
 * both share handleAnalyticsEvent().
 */
export class KafkaAnalyticsConsumer {
	private kafka = new Kafka({
		clientId: "analytics-consumer",
		brokers: [`${__CONFIG__.KAFKA.KAFKA_HOST}:${__CONFIG__.KAFKA.KAFKA_PORT}`],
		retry: {
			initialRetryTime: 100,
			retries: 3,
		},
	});
	private consumer = this.kafka.consumer({
		groupId: "analytics-group",
		sessionTimeout: 30000,
		heartbeatInterval: 3000,
	});
	private retryCount = 0;
	private readonly maxRetries = 10;

	async start() {
		try {
			await this.consumer.connect();
			Logging.dev("Connected to Kafka Consumer", "notice");
			this.retryCount = 0;

			await this.consumer.subscribe({
				topic: "notification-events",
				fromBeginning: false,
			});
			Logging.dev("Subscribed to Consumer topic", "info");

			await this.consumer.run({
				eachMessage: async ({ topic, partition, message }) => {
					try {
						const raw = message.value?.toString();
						if (!raw) {
							Logging.dev(`[KafkaConsumer] empty message on ${topic}:${partition}`, "alert");
							return;
						}

						await handleAnalyticsEvent(raw, "KafkaConsumer");
					} catch (err: any) {
						Logging.dev(`[KafkaConsumer] eachMessage error: ${err?.message || err}`, "error");
					}
				},
			});
		} catch (error) {
			console.error("Kafka consumer error:", error);
			if (this.retryCount < this.maxRetries) {
				const delay = Math.min(1000 * 2 ** this.retryCount, 60000);
				this.retryCount++;
				setTimeout(() => this.start(), delay);
			} else {
				console.error("Kafka consumer max retries reached, giving up.");
			}
		}
	}

	async stop() {
		await this.consumer.disconnect();
	}
}
