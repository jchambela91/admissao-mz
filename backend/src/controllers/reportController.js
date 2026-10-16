import ReportService from "../services/reportService.js";


class ReportController {

    // --------------------------------------------------
    // GET /api/reports/overview?period=day|week|month|all
    // --------------------------------------------------
    async overview(req, res) {

        try {

            const report =
                await ReportService.overview(
                    req.query.period
                );

            return res.json({
                success: true,
                report
            });

        } catch (error) {

            return res
                .status(400)
                .json({
                    success: false,
                    message: error.message
                });
        }

    }

}


export default new ReportController();
