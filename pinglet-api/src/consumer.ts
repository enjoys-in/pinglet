import "dotenv/config";
import "reflect-metadata";
import { register } from "tsconfig-paths";
import tsConfig from "../tsconfig.json";
register({ baseUrl: __dirname, paths: tsConfig.compilerOptions.paths });
// Transport is chosen by EVENT_BUS_DRIVER / EVENT_BUS_CONSUME_FROM (default: valkey).
// The Kafka-only KafkaAnalyticsConsumer is still available in handlers/services/kafka.
import { AnalyticsStreamConsumer } from "./handlers/services/analytics-stream.consumer";

const analyticsConsumer = new AnalyticsStreamConsumer();
analyticsConsumer.start();

const shutdown = async (signal: string) => {
	console.log(`[Consumer] ${signal} — shutting down`);
	await analyticsConsumer.stop().catch(() => {});
	process.exit(0);
};
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
