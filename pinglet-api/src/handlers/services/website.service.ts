import { WebsiteEntity } from "@/factory/entities/website.entity";
import { InjectRepository } from "@/factory/typeorm";
import type {
	DeepPartial,
	FindManyOptions,
	FindOneOptions,
	FindOptionsWhere,
	Repository,
} from "typeorm";
class WebsiteService {
	constructor(private readonly websiteRepo: Repository<WebsiteEntity>) {
		this.websiteRepo = websiteRepo;
	}
	createNewWebsite(website: DeepPartial<WebsiteEntity>) {
		const newWebsite = this.websiteRepo.create(website);
		return this.websiteRepo.save(newWebsite);
	}
	getAllWebsites(opts?: FindManyOptions<WebsiteEntity>) {
		return this.websiteRepo.find(opts);
	}
	getWebsiteById(id: number) {
		return this.websiteRepo.findOneBy({ id });
	}
	getWebsiteWithOptions(opts?: FindOneOptions<WebsiteEntity>) {
		return this.websiteRepo.findOne(opts || {});
	}
	getWebsitesByUserId(id: number) {
		return this.websiteRepo.find({ where: { user: { id: id } } });
	}
	getWebsitesByDomain(domain: string) {
		return this.websiteRepo.findOneBy({ domain });
	}
	getWebsitesByProject(unique_id: string) {
		return this.websiteRepo.findOne({
			where: {
				projects: { unique_id },
			},
		});
	}
	/** Owner-scoped update; check `.affected`. */
	updateWebsiteForUser(id: number, userId: number, data: DeepPartial<WebsiteEntity>) {
		return this.websiteRepo.update({ id, user: { id: userId } }, data as any);
	}
	/** Owner-scoped soft delete; check `.affected`. */
	deleteWebsiteForUser(id: number, userId: number) {
		return this.websiteRepo.softDelete({ id, user: { id: userId } });
	}
	/** Owner-scoped restore of a soft-deleted website. */
	restoreWebsiteForUser(domain: string, userId: number) {
		return this.websiteRepo.restore({ domain, user: { id: userId } });
	}
}

export const websiteService = new WebsiteService(
	InjectRepository(WebsiteEntity),
);
