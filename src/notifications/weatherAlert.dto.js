/**
 * @swagger
 * components:
 *   schemas:
 *
 *     WeatherAlertProcessDTO:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: true
 *         message:
 *           type: string
 *           example: Weather alert processing completed.
 *         data:
 *           $ref: '#/components/schemas/WeatherAlertProcessDataDTO'
 *
 *     WeatherAlertProcessDataDTO:
 *       type: object
 *       properties:
 *         districtsFound:
 *           type: integer
 *           example: 5
 *         districtsChecked:
 *           type: integer
 *           example: 5
 *         alertsFound:
 *           type: integer
 *           example: 3
 *         notificationsCreated:
 *           type: integer
 *           example: 25
 *         errors:
 *           type: array
 *           items:
 *             type: string
 *           example: []
 *         results:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/WeatherAlertDistrictResultDTO'
 *
 *     WeatherAlertDistrictResultDTO:
 *       type: object
 *       properties:
 *         districtId:
 *           type: string
 *           example: "123"
 *         alertsFound:
 *           type: integer
 *           example: 2
 *         notificationsCreated:
 *           type: integer
 *           example: 10
 *
 *     WeatherAlertErrorDTO:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: false
 *         statusCode:
 *           type: integer
 *           example: 500
 *         message:
 *           type: string
 *           example: Unable to process weather alerts.
 */