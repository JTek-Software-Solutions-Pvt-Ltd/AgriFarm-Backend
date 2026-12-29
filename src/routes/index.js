import authRoutes from "../auth/auth.routes.js";
import cropRoutes from "../crop/crop.routes.js";
import weatherRoutes from "../weather/weather.routes.js";
import cropPriceRoutes from "../cropPrice/cropPrice.routes.js";
import locationRoutes from "../location/location.routes.js"
import cropCalendarRoutes from "../cropCalendar/cropCalendar.routes.js";
import mandiRoutes from "../mandi/mandi.routes.js";
import notificationRoutes from "../notifications/notification.routes.js";
import weatherAlertRoutes from "../notifications/weatherAlert.routes.js";

export const registerRoutes = (app) => {

    app.use("/api/auth", authRoutes);
    app.use("/api/crop", cropRoutes);
    app.use("/api/weather", weatherRoutes);
    app.use("/api/cropPrice", cropPriceRoutes);
    app.use("/api/location", locationRoutes);
    app.use("/api/cropCalendar", cropCalendarRoutes);
    app.use("/api/mandi", mandiRoutes);
    app.use("/api/notifications/weather-alert", weatherAlertRoutes);
    app.use("/api/notifications", notificationRoutes);    
};