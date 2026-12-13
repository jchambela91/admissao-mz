import test from "node:test";
import assert from "node:assert/strict";
import { examListCount } from "../src/utils/examListCount.js";

test("a lista e o filtro contam revisões antigas sem duplicar as questões", () => {
    const legacy = { status: "review", total_questions: "0", review_question_count: 39 };
    assert.equal(examListCount(legacy), 39);
    assert.equal(examListCount({ ...legacy, status: "published" }), 0);
    assert.equal(examListCount({ ...legacy, total_questions: 40 }), 40);
    assert.equal(examListCount({ status: "review" }), 0);
    assert.equal(legacy.total_questions, "0");
});
