from app.models.attendant import Attendant
from app.repositories.dashboard_repository import DashboardRepository
from app.services.shop_service import ShopService


class DashboardService:
    def __init__(
        self,
        dashboard_repository: DashboardRepository,
        shop_service: ShopService,
    ) -> None:
        self.dashboard_repository = dashboard_repository
        self.shop_service = shop_service

    async def get_dashboard(self, *, attendant: Attendant) -> dict:
        shops = await self.shop_service.list_shops(attendant=attendant)
        owner_id = self.shop_service.owner_id_for(attendant)
        summary = await self.dashboard_repository.summary(
            shop_ids=[shop.uuid for shop in shops],
            owner_id=owner_id,
        )
        summary["shops"] = shops
        return summary
