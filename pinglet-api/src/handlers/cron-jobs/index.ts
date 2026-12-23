import { CronJob } from "@/utils/decorators/cron-job.decorator";
import { notificationFlusherService } from "../services/notificationFlusher";

class CronJobs {
	@CronJob("EVERY_10_SECONDS")
	async FlushDataToDb() {
		// Flushes counters + logs and drains the retry queues; overlapping runs are skipped
		// inside the service, and errors are caught there (no unhandled rejections).
		await notificationFlusherService.fetchAllRegisteredProjects();
	}
}

export default new CronJobs();
