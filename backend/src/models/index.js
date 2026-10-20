import sequelize from "../config/database.js";
import User from "./User.js"
import Client from "./Client.js";
import Account from "./Account.js";
import Transaction from "./Transaction.js";
import Role from "./Role.js";
import University from "./University.js";
import Faculty from "./Faculty.js";
import Course from "./Course.js";
import Subject from "./Subject.js";
import CourseSubject from "./CourseSubject.js";
import Topic from "./Topic.js";
import Question from "./Questions.js";
import QuestionOption from "./QuestionOption.js";
import Exam from "./Exam.js";
import ExamDocument from "./ExamDocument.js";
import ExamExtractionJob from "./ExamExtractionJob.js";
import ExtractedQuestion from "./ExtractedQuestion.js";
import ExtractedQuestionOption from "./ExtractedQuestionOption.js";
import ExamQuestion from "./ExamQuestion.js";
import ExamAttempt from "./ExamAttempt.js";
import StudentAnswer from "./StudentAnswer.js";
import Edital from "./Edital.js";
import ContactMessage from "./ContactMessage.js";
import StudyMaterial from "./StudyMaterial.js";
import StudentProgress from "./StudentProgress.js";
import SubscriptionPlan from "./SubscriptionPlan.js";
import SubscriptionPayment from "./SubscriptionPayment.js";
import MpesaTransaction from "./MpesaTransaction.js";

Role.hasMany(User, {
    foreignKey: "role_id",
    as: "users",
});

User.belongsTo(Role, {
    foreignKey: "role_id",
    as: "role",
});

Account.hasMany(Transaction,{
        foreignKey: "account_id",
        as: "transactions"
    }
);

Transaction.belongsTo(Account,{
        foreignKey: "account_id",
        as: "account"
    }
);

Client.hasMany(Transaction,{
        foreignKey: "client_id",
        as: "transactions"
    }
);

Client.hasMany(SubscriptionPayment, { foreignKey: "client_id", as: "subscriptionPayments" });
SubscriptionPayment.belongsTo(Client, { foreignKey: "client_id", as: "client" });
SubscriptionPlan.hasMany(SubscriptionPayment, { foreignKey: "plan_id", as: "payments" });
SubscriptionPayment.belongsTo(SubscriptionPlan, { foreignKey: "plan_id", as: "plan" });
SubscriptionPayment.hasOne(MpesaTransaction, { foreignKey: "subscription_payment_id", as: "mpesaTransaction" });
MpesaTransaction.belongsTo(SubscriptionPayment, { foreignKey: "subscription_payment_id", as: "subscriptionPayment" });
Client.hasMany(MpesaTransaction, { foreignKey: "client_id", as: "mpesaTransactions" });
MpesaTransaction.belongsTo(Client, { foreignKey: "client_id", as: "client" });
SubscriptionPayment.hasOne(Transaction, { foreignKey: "subscription_payment_id", as: "accountingTransaction" });
Transaction.belongsTo(SubscriptionPayment, { foreignKey: "subscription_payment_id", as: "subscriptionPayment" });


Transaction.belongsTo(Client,{
        foreignKey: "client_id",
        as: "client"
    }
);

User.hasMany(Transaction,{
        foreignKey: "user_id",
        as: "transactions"
    }
);


Transaction.belongsTo(User,{
        foreignKey: "user_id",
        as: "user"
    }
);

University.hasMany(Course, {
    foreignKey: "university_id",
    as: "courses"
});

Course.belongsTo(University, {
    foreignKey: "university_id",
    as: "university"
});

// ======================================================
// UNIVERSITY -> FACULTY -> COURSE
// ======================================================

University.hasMany(Faculty, {
    foreignKey: "university_id",
    as: "faculties"
});

Faculty.belongsTo(University, {
    foreignKey: "university_id",
    as: "university"
});

Faculty.hasMany(Course, {
    foreignKey: "faculty_id",
    as: "courses"
});

Course.belongsTo(Faculty, {
    foreignKey: "faculty_id",
    as: "faculty"
});

Course.belongsToMany(Subject, {
    through: CourseSubject,
    foreignKey: "course_id",
    otherKey: "subject_id",
    as: "subjects"
});

Subject.belongsToMany(Course, {
    through: CourseSubject,
    foreignKey: "subject_id",
    otherKey: "course_id",
    as: "courses"
});


// Relações diretas com a pivot

Course.hasMany(CourseSubject, {
    foreignKey: "course_id",
    as: "courseSubjects"
});

CourseSubject.belongsTo(Course, {
    foreignKey: "course_id",
    as: "course"
});


Subject.hasMany(CourseSubject, {
    foreignKey: "subject_id",
    as: "courseSubjects"
});

CourseSubject.belongsTo(Subject, {
    foreignKey: "subject_id",
    as: "subject"
});

Subject.hasMany(Topic, {
    foreignKey: "subject_id",
    as: "topics"
});

Topic.belongsTo(Subject, {
    foreignKey: "subject_id",
    as: "subject"
});

Topic.hasMany(Question, {
    foreignKey: "topic_id",
    as: "questions"
});

Question.belongsTo(Topic, {
    foreignKey: "topic_id",
    as: "topic"
});


// ======================================================
// QUESTION -> OPTIONS
// ======================================================

Question.hasMany(QuestionOption, {
    foreignKey: "question_id",
    as: "options",
    onDelete: "CASCADE"
});

QuestionOption.belongsTo(Question, {
    foreignKey: "question_id",
    as: "question"
});

University.hasMany(Exam, {
    foreignKey: "university_id",
    as: "exams"
});

Exam.belongsTo(University, {
    foreignKey: "university_id",
    as: "university"
});


Subject.hasMany(Exam, {
    foreignKey: "subject_id",
    as: "exams"
});

Exam.belongsTo(Subject, {
    foreignKey: "subject_id",
    as: "subject"
});


Exam.hasMany(ExamDocument, {
    foreignKey: "exam_id",
    as: "documents",
    onDelete: "CASCADE"
});

ExamDocument.belongsTo(Exam, {
    foreignKey: "exam_id",
    as: "exam"
});

// ======================================================
// EXAM DOCUMENT -> EXTRACTION JOBS
// ======================================================

ExamDocument.hasMany(
    ExamExtractionJob,
    {
        foreignKey:
            "exam_document_id",
        as: "extractionJobs"
    }
);

ExamExtractionJob.belongsTo(
    ExamDocument,
    {
        foreignKey:
            "exam_document_id",
        as: "document"
    }
);


// ======================================================
// EXTRACTION JOB -> EXTRACTED QUESTIONS
// ======================================================

ExamExtractionJob.hasMany(
    ExtractedQuestion,
    {
        foreignKey:
            "extraction_job_id",
        as: "questions"
    }
);

ExtractedQuestion.belongsTo(
    ExamExtractionJob,
    {
        foreignKey:
            "extraction_job_id",
        as: "extractionJob"
    }
);


// ======================================================
// EXAM -> EXTRACTED QUESTIONS
// ======================================================

Exam.hasMany(
    ExtractedQuestion,
    {
        foreignKey:
            "exam_id",
        as: "extractedQuestions"
    }
);

ExtractedQuestion.belongsTo(
    Exam,
    {
        foreignKey:
            "exam_id",
        as: "exam"
    }
);


// ======================================================
// TOPIC -> EXTRACTED QUESTIONS
// ======================================================

Topic.hasMany(
    ExtractedQuestion,
    {
        foreignKey:
            "topic_id",
        as: "extractedQuestions"
    }
);

ExtractedQuestion.belongsTo(
    Topic,
    {
        foreignKey:
            "topic_id",
        as: "topic"
    }
);


// ======================================================
// EXTRACTED QUESTION -> OPTIONS
// ======================================================

ExtractedQuestion.hasMany(
    ExtractedQuestionOption,
    {
        foreignKey:
            "extracted_question_id",
        as: "options"
    }
);

ExtractedQuestionOption.belongsTo(
    ExtractedQuestion,
    {
        foreignKey:
            "extracted_question_id",
        as: "question"
    }
);

// ======================================================
// EXAM <-> QUESTIONS
// ======================================================

Exam.belongsToMany(
    Question,
    {
        through: ExamQuestion,
        foreignKey: "exam_id",
        otherKey: "question_id",
        as: "questions"
    }
);


Question.belongsToMany(
    Exam,
    {
        through: ExamQuestion,
        foreignKey: "question_id",
        otherKey: "exam_id",
        as: "exams"
    }
);


// Relação direta com pivot

Exam.hasMany(
    ExamQuestion,
    {
        foreignKey: "exam_id",
        as: "examQuestions"
    }
);


ExamQuestion.belongsTo(
    Exam,
    {
        foreignKey: "exam_id",
        as: "exam"
    }
);


Question.hasMany(
    ExamQuestion,
    {
        foreignKey: "question_id",
        as: "examQuestions"
    }
);


ExamQuestion.belongsTo(
    Question,
    {
        foreignKey: "question_id",
        as: "question"
    }
);

// ======================================================
// USER -> EXAM ATTEMPTS
// ======================================================

User.hasMany(
    ExamAttempt,
    {
        foreignKey: "user_id",
        as: "examAttempts"
    }
);

ExamAttempt.belongsTo(
    User,
    {
        foreignKey: "user_id",
        as: "student"
    }
);

Client.hasMany( ExamAttempt, { foreignKey: "client_id", as: "examAttempts" } );
 ExamAttempt.belongsTo( Client, { foreignKey: "client_id", as: "client" } );

// ======================================================
// EXAM -> ATTEMPTS
// ======================================================

Exam.hasMany(
    ExamAttempt,
    {
        foreignKey: "exam_id",
        as: "attempts"
    }
);

ExamAttempt.belongsTo(
    Exam,
    {
        foreignKey: "exam_id",
        as: "exam"
    }
);

// ======================================================
// EXAM ATTEMPT -> STUDENT ANSWERS
// ======================================================

ExamAttempt.hasMany(
    StudentAnswer,
    {
        foreignKey:
            "exam_attempt_id",
        as:
            "answers"
    }
);

StudentAnswer.belongsTo(
    ExamAttempt,
    {
        foreignKey:
            "exam_attempt_id",
        as:
            "attempt"
    }
);


// ======================================================
// EXAM QUESTION -> STUDENT ANSWERS
// ======================================================

ExamQuestion.hasMany(StudentAnswer,{
        foreignKey:"exam_question_id",
        as: "studentAnswers"
    }
);

StudentAnswer.belongsTo(
    ExamQuestion,
    {
        foreignKey:
            "exam_question_id",
        as:
            "examQuestion"
    }
);


// ======================================================
// SELECTED OPTION
// ======================================================

QuestionOption.hasMany(
    StudentAnswer,
    {
        foreignKey:
            "selected_option_id",
        as:
            "studentAnswers"
    }
);

StudentAnswer.belongsTo(
    QuestionOption,
    {
        foreignKey:
            "selected_option_id",
        as:
            "selectedOption"
    }
);

// ======================================================
// EDITAIS -> UNIVERSITY (PDFs públicos do website)
// ======================================================

University.hasMany(
    Edital,
    {
        foreignKey: "university_id",
        as: "editais"
    }
);

Edital.belongsTo(
    University,
    {
        foreignKey: "university_id",
        as: "university"
    }
);

// ======================================================
// MATERIAIS DE ESTUDO -> SUBJECT / TOPIC
// ======================================================

Subject.hasMany(
    StudyMaterial,
    {
        foreignKey: "subject_id",
        as: "studyMaterials"
    }
);

StudyMaterial.belongsTo(
    Subject,
    {
        foreignKey: "subject_id",
        as: "subject"
    }
);

Topic.hasMany(
    StudyMaterial,
    {
        foreignKey: "topic_id",
        as: "studyMaterials"
    }
);

StudyMaterial.belongsTo(
    Topic,
    {
        foreignKey: "topic_id",
        as: "topic"
    }
);

// ======================================================
// PROGRESSO DO ALUNO -> CLIENT / MATERIAL / SUBJECT
// ======================================================

Client.hasMany(
    StudentProgress,
    {
        foreignKey: "client_id",
        as: "progress"
    }
);

StudentProgress.belongsTo(
    Client,
    {
        foreignKey: "client_id",
        as: "client"
    }
);

StudyMaterial.hasMany(
    StudentProgress,
    {
        foreignKey: "study_material_id",
        as: "progress"
    }
);

StudentProgress.belongsTo(
    StudyMaterial,
    {
        foreignKey: "study_material_id",
        as: "material"
    }
);

StudentProgress.belongsTo(
    Subject,
    {
        foreignKey: "subject_id",
        as: "subject"
    }
);

export {sequelize,User,Role,Client,Account,Transaction,SubscriptionPlan,SubscriptionPayment,MpesaTransaction,University, Faculty,
    Course,Subject,CourseSubject,Topic,Question,QuestionOption,Exam,ExamDocument
    ,ExamExtractionJob,ExtractedQuestion,ExtractedQuestionOption,ExamQuestion,ExamAttempt,StudentAnswer,Edital,StudyMaterial,StudentProgress,ContactMessage}

