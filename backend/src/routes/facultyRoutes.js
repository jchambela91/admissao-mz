import express from "express";

import FacultyController
    from "../controllers/facultyController.js";

import authMiddleware
    from "../middleware/authMiddleware.js";

import roleMiddleware
    from "../middleware/roleMiddleware.js";


const router = express.Router();


// Leitura publica (usada pela area do estudante)
router.get(
    "/",
    FacultyController.index.bind(FacultyController)
);

router.get(
    "/university/:universityId",
    FacultyController.byUniversity.bind(FacultyController)
);

router.get(
    "/:id",
    FacultyController.show.bind(FacultyController)
);


// Escrita: apenas administrador
router.post(
    "/",
    authMiddleware,
    roleMiddleware(1),
    FacultyController.create.bind(FacultyController)
);

router.put(
    "/:id",
    authMiddleware,
    roleMiddleware(1),
    FacultyController.update.bind(FacultyController)
);

router.delete(
    "/:id",
    authMiddleware,
    roleMiddleware(1),
    FacultyController.delete.bind(FacultyController)
);


export default router;
