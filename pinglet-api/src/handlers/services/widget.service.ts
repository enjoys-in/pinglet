import { WidgetEntity } from "@/factory/entities/widget.entity";
import { InjectRepository } from "@/factory/typeorm";
import type { DeepPartial, FindManyOptions, FindOptionsWhere, Repository } from "typeorm";
class WidgetServiceImpl {
	constructor(private readonly widgetRepo: Repository<WidgetEntity>) {
		this.widgetRepo = widgetRepo;
	}
	createNewWidget(Widget: DeepPartial<WidgetEntity>) {
		const newWidget = this.widgetRepo.create(Widget);
		return this.widgetRepo.save(newWidget);
	}
	getAllWidgets(opts?: FindManyOptions<WidgetEntity>) {
		return this.widgetRepo.find(opts);
	}
	getWidgetById(id: number) {
		return this.widgetRepo.findOneBy({ id });
	}
	getWidgetByWidgetId(widgetId: string) {
		return this.widgetRepo.findOneBy({ widget_id: widgetId });
	}
	/**
	 * Owner-scoped lookup by numeric id OR the public widget_id token.
	 * Returns null for anything not owned by `userId` (same as "not found").
	 */
	findOwnedWidget(idOrWidgetId: unknown, userId: number) {
		if (typeof idOrWidgetId !== "string" || !idOrWidgetId || idOrWidgetId.length > 128) {
			return Promise.resolve(null);
		}
		const owner = { user: { id: userId } };
		const where: FindOptionsWhere<WidgetEntity>[] = [{ widget_id: idOrWidgetId, ...owner }];
		if (/^\d{1,15}$/.test(idOrWidgetId)) where.push({ id: Number(idOrWidgetId), ...owner });
		return this.widgetRepo.findOne({ where });
	}
	getWidgetsByUserId(id: number) {
		return this.widgetRepo.find({ where: { user: { id } } });
	}
	updateWidget(id: number, data: DeepPartial<WidgetEntity>) {
		return this.widgetRepo.update(id, data);
	}
	deleteWidget(id: number) {
		return this.widgetRepo.softDelete(id);
	}
}

export const WidgetService = new WidgetServiceImpl(InjectRepository(WidgetEntity));
