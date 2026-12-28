-- AlterEnum
ALTER TYPE "question_response_character_types" ADD VALUE 'ATTACHMENT';

-- AlterEnum
ALTER TYPE "question_types" ADD VALUE 'ATTACHMENT';

-- CreateTable
CREATE TABLE "attachment_response" (
    "id" SERIAL NOT NULL,
    "user_id" TEXT NOT NULL,
    "form_submission_id" INTEGER NOT NULL,
    "question_id" INTEGER NOT NULL,
    "registered" BOOLEAN NOT NULL,
    "uploaded" BOOLEAN NOT NULL,
    "storage_link" TEXT,

    CONSTRAINT "attachment_response_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "attachment_response" ADD CONSTRAINT "attachment_response_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attachment_response" ADD CONSTRAINT "attachment_response_form_submission_id_fkey" FOREIGN KEY ("form_submission_id") REFERENCES "form_submission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attachment_response" ADD CONSTRAINT "attachment_response_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "question"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
