import adminSQLiteDb from "@/lib/capacitor/sqlite/adminSQLiteDb/adminSQLiteDb";
import { sqliteBooleanSchema } from "@/lib/capacitor/sqlite/helpers";
import type {
  SQLiteBulkInsertOperation,
  SQLiteTransactionOperation,
} from "@/lib/capacitor/sqlite/sqlite";
import dayjs from "@/lib/dayjs";
import { BooleanResponseValue } from "@/lib/enums/formSubmissionResponse";
import type { FormSubmissionData } from "@/lib/serverFunctions/mutations/formSubmission";
import type {
  FormSubmissionCategoryItem,
  FormSubmissionQuestionItem,
} from "@/lib/serverFunctions/queries/formSubmission";
import {
  type FormItemGeometry,
  type FormSubmissionOptionValueWithOverride,
  type SerializedFormValues,
  attachmentResponseValueSchema,
} from "@/lib/types/formSubmission/responseFormTypes";
import type { QuestionItem } from "@/lib/types/forms/formStructure";
import { FormItemUtils } from "@/lib/utils/formTreeUtils";
import {
  deserializeResponseGeometriesFromWkt,
  groupResponseGeometriesByQuestion,
  serializeResponseGeometryToWkt,
} from "@/lib/utils/responseGeometry";
import {
  OptionTypes,
  QuestionGeometryTypes,
  QuestionResponseCharacterTypes,
  QuestionTypes,
} from "@prisma/client";
import { z } from "zod";

import { geometryTypesSchema, getAdminSQLiteFormStructure } from "./form";

const formSubmissionSchema = z.object({
  formId: z.coerce.number(),
  driveFolderUrl: z.string().nullable(),
});

const responsesSchema = z.array(
  z.object({
    questionId: z.coerce.number(),
    response: z.string().nullable(),
  }),
);

const responseOptionsSchema = z.array(
  z.object({
    questionId: z.coerce.number(),
    optionId: z.coerce.number(),
    overrideValue: z.string().nullable(),
  }),
);

const attachmentResponsesSchema = z.array(
  z.object({
    questionId: z.coerce.number(),
    registered: sqliteBooleanSchema,
    uploaded: sqliteBooleanSchema,
    storageLink: z.string().nullable(),
  }),
);

const responseGeometriesSchema = z.array(
  z.object({
    questionId: z.coerce.number(),
    geometry: z.string().nullable(),
    description: z.string().nullable(),
  }),
);

const formItemGeometryRowsSchema = z.array(
  z.object({
    id: z.coerce.number(),
    formItemId: z.coerce.number(),
    itemType: z.enum(["CATEGORY", "SUBCATEGORY"]),
    geometry: z.string().nullable(),
    description: z.string().nullable(),
  }),
);

const formItemGeometryConfigurationSchema = z.array(
  z.object({
    id: z.coerce.number(),
    subcategoryId: z.coerce.number().nullable(),
    allowGeometryAssociation: sqliteBooleanSchema,
    geometryTypes: geometryTypesSchema,
  }),
);

const responseQuestionSchema = z.array(
  z.object({
    id: z.coerce.number(),
    questionType: z.nativeEnum(QuestionTypes),
    characterType: z.nativeEnum(QuestionResponseCharacterTypes),
  }),
);

const isSerializedOptionValueWithOverride = (
  response: unknown,
): response is {
  value: number;
  override: string | number | boolean | null;
} =>
  typeof response === "object" &&
  response !== null &&
  "value" in response &&
  typeof response.value === "number" &&
  "override" in response;

const toOptionResponseValue = (
  response: unknown,
): FormSubmissionOptionValueWithOverride | null => {
  const optionValue =
    isSerializedOptionValueWithOverride(response) ?
      response.value
    : Number(response);

  if (!Number.isFinite(optionValue)) {
    return null;
  }

  return {
    value: optionValue,
    override:
      (
        isSerializedOptionValueWithOverride(response) &&
        response.override !== null
      ) ?
        String(response.override)
      : null,
  };
};

const getAdminSQLiteFormSubmissionCreateOperation = ({
  formId,
  driveFolderUrl = null,
}: {
  formId: number;
  driveFolderUrl?: string | null;
}): SQLiteTransactionOperation => ({
  statement: `INSERT INTO form_submission (form_id, drive_folder_url) VALUES (?, ?)`,
  values: [formId, driveFolderUrl],
});

const getAdminSQLiteFormSubmissionResponseGeometries = async ({
  formSubmissionId,
  publicQuestionsOnly = false,
}: {
  formSubmissionId: number;
  publicQuestionsOnly?: boolean;
}) => {
  const responseGeometriesValues = await adminSQLiteDb.query({
    statement: `
      SELECT
        rg.question_id AS questionId,
        rg.geometry,
        rg.description
      FROM response_geometry rg
      INNER JOIN question q ON q.id = rg.question_id
      WHERE rg.form_submission_id = ?
        ${publicQuestionsOnly ? "AND q.is_public = 1" : ""}
      ORDER BY rg.id
    `,
    values: [formSubmissionId],
  });

  return groupResponseGeometriesByQuestion(
    responseGeometriesSchema.parse(responseGeometriesValues.values),
  );
};

const getAdminSQLiteFormSubmissionFormItemGeometries = async ({
  formSubmissionId,
}: {
  formSubmissionId: number;
}): Promise<FormItemGeometry[]> => {
  const formItemGeometryValues = await adminSQLiteDb.query({
    statement: `
      SELECT
        fig.id,
        fig.form_item_id AS formItemId,
        CASE WHEN fi.subcategory_id IS NULL
          THEN 'CATEGORY'
          ELSE 'SUBCATEGORY'
        END AS itemType,
        fig.geometry,
        fig.description
      FROM form_item_geometry fig
      INNER JOIN form_item fi ON fi.id = fig.form_item_id
      WHERE fig.form_submission_id = ?
        AND fig.active = 1
      ORDER BY fig.id
    `,
    values: [formSubmissionId],
  });
  const rows = formItemGeometryRowsSchema.parse(formItemGeometryValues.values);
  const formItemGeometriesByItem = new Map<number, FormItemGeometry>();

  for (const row of rows) {
    const formItemGeometry =
      formItemGeometriesByItem.get(row.formItemId) ??
      ({
        formItemId: row.formItemId,
        itemType: row.itemType,
        geometries: [],
      } satisfies FormItemGeometry);

    for (const geometry of deserializeResponseGeometriesFromWkt(row.geometry)) {
      formItemGeometry.geometries.push({
        ...geometry,
        localId: String(row.id),
        description: row.description,
      });
    }

    formItemGeometriesByItem.set(row.formItemId, formItemGeometry);
  }

  return Array.from(formItemGeometriesByItem.values());
};

type GetAdminSQLiteFormSubmissionDataParams = {
  formSubmissionId: number;
  includeCalculations: boolean;
  publicQuestionsOnly?: boolean;
};

const getAdminSQLiteFormSubmissionData = async ({
  formSubmissionId,
  includeCalculations,
  publicQuestionsOnly = false,
}: GetAdminSQLiteFormSubmissionDataParams) => {
  const formSubmissionValues = await adminSQLiteDb.query({
    statement: `
      SELECT form_id AS formId, drive_folder_url AS driveFolderUrl
      FROM form_submission
      WHERE id = ?
      LIMIT 1
    `,
    values: [formSubmissionId],
  });
  const formSubmission = formSubmissionSchema.safeParse(
    formSubmissionValues.values[0],
  );
  if (!formSubmission.success) {
    throw new Error("Submissão de formulário não encontrada");
  }

  const { formId } = formSubmission.data;
  const driveFolderUrl =
    publicQuestionsOnly ? null : formSubmission.data.driveFolderUrl;
  const [
    formStructure,
    responsesValues,
    responseOptionsValues,
    attachmentValues,
    geometries,
    formItemGeometries,
  ] = await Promise.all([
    getAdminSQLiteFormStructure({
      formId,
      publicQuestionsOnly,
      includeCalculations,
    }),
    adminSQLiteDb.query({
      statement: `
          SELECT r.question_id AS questionId, r.response
          FROM response r
          INNER JOIN question q ON q.id = r.question_id
          WHERE r.form_submission_id = ?
            ${publicQuestionsOnly ? "AND q.is_public = 1" : ""}
        `,
      values: [formSubmissionId],
    }),
    adminSQLiteDb.query({
      statement: `
          SELECT
            ro.question_id AS questionId,
            ro.option_id AS optionId,
            ro.override_value AS overrideValue
          FROM response_option ro
          INNER JOIN question q ON q.id = ro.question_id
          WHERE ro.form_submission_id = ?
            AND ro.option_id IS NOT NULL
            ${publicQuestionsOnly ? "AND q.is_public = 1" : ""}
          ORDER BY ro.created_at ASC, ro.id ASC
        `,
      values: [formSubmissionId],
    }),
    adminSQLiteDb.query({
      statement: `
          SELECT
            ar.question_id AS questionId,
            ar.registered,
            ar.uploaded,
            ar.storage_link AS storageLink
          FROM attachment_response ar
          INNER JOIN question q ON q.id = ar.question_id
          WHERE ar.form_submission_id = ?
            ${publicQuestionsOnly ? "AND q.is_public = 1" : ""}
        `,
      values: [formSubmissionId],
    }),
    getAdminSQLiteFormSubmissionResponseGeometries({
      formSubmissionId,
      publicQuestionsOnly,
    }),
    getAdminSQLiteFormSubmissionFormItemGeometries({ formSubmissionId }),
  ]);

  const responses = responsesSchema.parse(responsesValues.values);
  const responseOptions = responseOptionsSchema.parse(
    responseOptionsValues.values,
  );
  const attachments = attachmentResponsesSchema.parse(attachmentValues.values);
  const attachmentByQuestionId = new Map(
    attachments.map(({ questionId, ...attachment }) => [
      questionId,
      attachment,
    ]),
  );
  const responseByQuestionId = new Map(
    responses.map((response) => [response.questionId, response.response]),
  );
  const responseOptionsByQuestionId = responseOptions.reduce<
    Map<number, typeof responseOptions>
  >((result, responseOption) => {
    const questionResponses = result.get(responseOption.questionId) ?? [];
    questionResponses.push(responseOption);
    result.set(responseOption.questionId, questionResponses);
    return result;
  }, new Map());
  const responsesFormValues: SerializedFormValues = {};

  const toQuestionItem = (
    question: QuestionItem,
  ): FormSubmissionQuestionItem => {
    const response = responseByQuestionId.get(question.questionId);
    const optionResponses =
      responseOptionsByQuestionId.get(question.questionId) ?? [];

    if (
      question.questionType === QuestionTypes.WRITTEN ||
      question.questionType === QuestionTypes.COUNTER
    ) {
      if (
        question.characterType === QuestionResponseCharacterTypes.NUMBER ||
        question.characterType === QuestionResponseCharacterTypes.PERCENTAGE ||
        question.characterType === QuestionResponseCharacterTypes.SCALE
      ) {
        responsesFormValues[question.questionId] =
          response ? Number(response) : null;
      } else {
        responsesFormValues[question.questionId] = response ?? null;
      }
    } else if (question.questionType === QuestionTypes.OPTIONS) {
      if (question.optionType === OptionTypes.RADIO) {
        const optionResponse = optionResponses[0];
        responsesFormValues[question.questionId] =
          optionResponse ?
            {
              value: optionResponse.optionId,
              override: optionResponse.overrideValue,
            }
          : null;
      } else if (question.optionType === OptionTypes.CHECKBOX) {
        responsesFormValues[question.questionId] = optionResponses.map(
          (optionResponse) => ({
            value: optionResponse.optionId,
            override: optionResponse.overrideValue,
          }),
        );
      }
    } else if (question.questionType === QuestionTypes.BOOLEAN) {
      responsesFormValues[question.questionId] =
        response === BooleanResponseValue.TRUE;
    } else if (question.questionType === "ATTACHMENT") {
      responsesFormValues[question.questionId] =
        attachmentByQuestionId.get(question.questionId) ?? null;
    }

    return {
      ...question,
      id: question.questionId,
      options: question.options?.map((option) => ({
        id: option.id,
        text: option.text,
        isOverridable: option.isOverridable ?? false,
      })),
    };
  };

  const categories = formStructure.categories
    .map((category): FormSubmissionCategoryItem => ({
      ...category,
      id: category.categoryId,
      categoryChildren: category.categoryChildren.reduce<
        FormSubmissionCategoryItem["categoryChildren"]
      >((children, child) => {
        if (FormItemUtils.isSubcategoryType(child)) {
          const questions = child.questions.map(toQuestionItem);
          if (questions.length > 0) {
            children.push({
              ...child,
              id: child.subcategoryId,
              questions,
            });
          }
          return children;
        }

        children.push(toQuestionItem(child));
        return children;
      }, []),
    }))
    .filter((category) => category.categoryChildren.length > 0);

  return {
    driveFolderUrl,
    formStructure: {
      formId: formStructure.formId,
      formName: formStructure.formName,
      categories,
      ...(includeCalculations ?
        { calculations: formStructure.calculations ?? [] }
      : {}),
    },
    responsesFormValues,
    geometries,
    formItemGeometries,
  };
};

type GetAdminSQLiteFormSubmissionUpdateOperationsParams = {
  formSubmissionId: number;
  formSubmission: FormSubmissionData;
  userId: string;
  updatedAt: Date;
};

const prepareFormSubmissionInsertOperations = ({
  table,
  columns,
  rows,
}: SQLiteBulkInsertOperation): SQLiteTransactionOperation[] => {
  // Keep each statement within the parameter limit of older SQLite versions.
  const rowsPerStatement = Math.floor(999 / columns.length);
  const rowPlaceholders = `(${columns.map(() => "?").join(", ")})`;
  const operations: SQLiteTransactionOperation[] = [];

  for (let start = 0; start < rows.length; start += rowsPerStatement) {
    const batch = rows.slice(start, start + rowsPerStatement);
    operations.push({
      statement: `INSERT INTO ${table} (${columns.join(", ")})
        VALUES ${batch.map(() => rowPlaceholders).join(", ")}`,
      values: batch.flat(),
    });
  }

  return operations;
};

const getAdminSQLiteFormSubmissionUpdateOperations = async ({
  formSubmissionId,
  formSubmission: {
    driveFolderUrl: nextDriveFolderUrl,
    responses,
    geometries,
    formItemGeometries: submittedFormItemGeometries,
  },
  userId,
  updatedAt,
}: GetAdminSQLiteFormSubmissionUpdateOperationsParams): Promise<
  SQLiteTransactionOperation[]
> => {
  const formSubmissionValues = await adminSQLiteDb.query({
    statement: `
      SELECT form_id AS formId, drive_folder_url AS driveFolderUrl
      FROM form_submission
      WHERE id = ?
      LIMIT 1
    `,
    values: [formSubmissionId],
  });
  const storedFormSubmission = formSubmissionSchema.safeParse(
    formSubmissionValues.values[0],
  );
  if (!storedFormSubmission.success) {
    throw new Error("Submissão de formulário não encontrada");
  }

  const formItemGeometries = submittedFormItemGeometries ?? [];
  const formItemIds = [
    ...new Set(formItemGeometries.map((item) => item.formItemId)),
  ];
  if (formItemIds.length !== formItemGeometries.length) {
    throw new Error("Há itens duplicados nas geometrias associadas!");
  }

  const formItemValues = await adminSQLiteDb.query({
    statement: `
      SELECT
        fi.id,
        fi.subcategory_id AS subcategoryId,
        CASE WHEN fi.subcategory_id IS NULL
          THEN c.allow_geometry_association
          ELSE s.allow_geometry_association
        END AS allowGeometryAssociation,
        CASE WHEN fi.subcategory_id IS NULL
          THEN c.geometry_types
          ELSE s.geometry_types
        END AS geometryTypes
      FROM form_item fi
      INNER JOIN category c ON c.id = fi.category_id
      LEFT JOIN subcategory s ON s.id = fi.subcategory_id
      WHERE fi.form_id = ?
        AND fi.question_id IS NULL
    `,
    values: [storedFormSubmission.data.formId],
  });
  const formItemConfigurations = formItemGeometryConfigurationSchema.parse(
    formItemValues.values,
  );
  const formItemConfigurationById = new Map(
    formItemConfigurations.map((item) => [item.id, item]),
  );
  if (
    formItemIds.some((formItemId) => !formItemConfigurationById.has(formItemId))
  ) {
    throw new Error("Um ou mais itens não pertencem ao formulário!");
  }

  for (const formItemGeometry of formItemGeometries) {
    const configuration = formItemConfigurationById.get(
      formItemGeometry.formItemId,
    );
    if (!configuration) {
      throw new Error("Item do formulário não encontrado!");
    }

    const itemType =
      configuration.subcategoryId === null ? "CATEGORY" : "SUBCATEGORY";
    if (formItemGeometry.itemType !== itemType) {
      throw new Error("Tipo do item da hierarquia inválido!");
    }
    if (!configuration.allowGeometryAssociation) {
      throw new Error("O item não permite associação de geometrias!");
    }

    for (const geometry of formItemGeometry.geometries) {
      const geometryType =
        geometry.type === "Point" ? QuestionGeometryTypes.POINT
        : geometry.type === "Polygon" ? QuestionGeometryTypes.POLYGON
        : null;
      if (
        !geometryType ||
        !configuration.geometryTypes.includes(geometryType)
      ) {
        throw new Error("Tipo de geometria não permitido para este item!");
      }
    }
  }

  const responseQuestionIds = Object.keys(responses).map((key) => Number(key));
  const requestedQuestionIds = new Set([
    ...responseQuestionIds,
    ...geometries.map((geometry) => geometry.questionId),
  ]);

  // Query all form questions to avoid SQLite's legacy 999-parameter limit.
  const questionValues = await adminSQLiteDb.query({
    statement: `
      SELECT DISTINCT
        q.id,
        q.question_type AS questionType,
        q.character_type AS characterType
      FROM question q
      INNER JOIN form_item fi ON fi.question_id = q.id
      WHERE fi.form_id = ?
    `,
    values: [storedFormSubmission.data.formId],
  });
  const questions = responseQuestionSchema
    .parse(questionValues.values)
    .filter((question) => requestedQuestionIds.has(question.id));

  if (questions.length !== requestedQuestionIds.size) {
    throw new Error("Uma ou mais questões não pertencem ao formulário!");
  }

  const writtenResponses: {
    questionId: number;
    value: string | number | null;
  }[] = [];
  const optionsResponses: {
    questionId: number;
    value: FormSubmissionOptionValueWithOverride[];
  }[] = [];
  const booleanResponses: { questionId: number; value: boolean }[] = [];
  const attachmentQuestionIds: number[] = [];
  const attachmentRows: SQLiteBulkInsertOperation["rows"][number][] = [];

  questions
    .filter((question) => Object.hasOwn(responses, question.id))
    .forEach((question) => {
      const response = responses[question.id];

      if (question.questionType === QuestionTypes.ATTACHMENT) {
        attachmentQuestionIds.push(question.id);
        if (response === null) return;

        const attachment = attachmentResponseValueSchema.parse(response);
        attachmentRows.push([
          userId,
          formSubmissionId,
          question.id,
          Number(attachment.registered),
          Number(attachment.uploaded),
          attachment.storageLink?.trim() || null,
        ]);
        return;
      }

      if (
        question.questionType === QuestionTypes.WRITTEN ||
        question.questionType === QuestionTypes.COUNTER
      ) {
        if (Array.isArray(response)) {
          throw new Error("Resposta em array enviada para questão escrita!");
        }
        if (typeof response === "object" && response !== null) {
          throw new Error("Resposta em objeto enviada para questão escrita!");
        }
        if (typeof response === "boolean") {
          throw new Error("Resposta em booleana enviada para questão escrita!");
        }

        let writtenResponse =
          question.questionType === QuestionTypes.COUNTER && response === null ?
            0
          : response;
        if (
          question.questionType === QuestionTypes.COUNTER &&
          (typeof writtenResponse !== "number" ||
            !Number.isInteger(writtenResponse) ||
            writtenResponse < 0)
        ) {
          throw new Error("Resposta inválida enviada para questão contador!");
        }
        if (question.characterType === QuestionResponseCharacterTypes.DATE) {
          writtenResponse =
            (
              typeof writtenResponse === "string" &&
              dayjs(writtenResponse, "DD/MM/YYYY", true).isValid()
            ) ?
              writtenResponse
            : null;
        } else if (
          question.characterType === QuestionResponseCharacterTypes.TIME
        ) {
          writtenResponse =
            (
              typeof writtenResponse === "string" &&
              dayjs(writtenResponse, "HH:mm", true).isValid()
            ) ?
              writtenResponse
            : null;
        } else if (
          question.characterType === QuestionResponseCharacterTypes.DATETIME
        ) {
          writtenResponse =
            (
              typeof writtenResponse === "string" &&
              dayjs(writtenResponse, "DD/MM/YYYY HH:mm", true).isValid()
            ) ?
              writtenResponse
            : null;
        }

        writtenResponses.push({
          questionId: question.id,
          value: writtenResponse ?? null,
        });
      } else if (question.questionType === QuestionTypes.OPTIONS) {
        if (!Array.isArray(response)) {
          const optionResponseValue = toOptionResponseValue(response);
          optionsResponses.push({
            questionId: question.id,
            value:
              response == null || optionResponseValue === null ?
                []
              : [optionResponseValue],
          });
        } else {
          optionsResponses.push({
            questionId: question.id,
            value: response
              .map(toOptionResponseValue)
              .filter(
                (item): item is FormSubmissionOptionValueWithOverride =>
                  item !== null,
              ),
          });
        }
      } else if (question.questionType === QuestionTypes.BOOLEAN) {
        if (typeof response !== "boolean") {
          throw new Error(
            "Resposta não booleana enviada para questão de verdadeiro ou falso!",
          );
        }
        booleanResponses.push({ questionId: question.id, value: response });
      }
    });

  const updatedAtISOString = updatedAt.toISOString();
  const responseRows = [
    ...writtenResponses.map(({ questionId, value }) => ({
      questionId,
      response: value === null ? null : String(value),
    })),
    ...booleanResponses.map(({ questionId, value }) => ({
      questionId,
      response: value ? BooleanResponseValue.TRUE : BooleanResponseValue.FALSE,
    })),
  ].map(({ questionId, response }) => [
    userId,
    formSubmissionId,
    questionId,
    response,
    updatedAtISOString,
    updatedAtISOString,
  ]);

  const responseOptionRows = optionsResponses.flatMap(({ questionId, value }) =>
    value.map(({ value: optionId, override }) => [
      userId,
      formSubmissionId,
      questionId,
      optionId,
      override,
      updatedAtISOString,
      updatedAtISOString,
    ]),
  );

  const geometryRows = geometries.flatMap(
    ({ questionId, geometries: questionGeometries }) =>
      questionGeometries.map((geometry) => [
        formSubmissionId,
        questionId,
        serializeResponseGeometryToWkt(geometry),
        geometry.description?.trim() || null,
        updatedAtISOString,
        updatedAtISOString,
      ]),
  );

  const formItemGeometryRows = formItemGeometries.flatMap(
    ({ formItemId, geometries: itemGeometries }) =>
      itemGeometries.map((geometry) => [
        formItemId,
        formSubmissionId,
        serializeResponseGeometryToWkt(geometry),
        geometry.description?.trim() || null,
        1,
        updatedAtISOString,
        updatedAtISOString,
      ]),
  );

  return [
    ...(nextDriveFolderUrl === undefined ?
      []
    : [
        {
          statement:
            "UPDATE form_submission SET drive_folder_url = ? WHERE id = ?",
          values: [nextDriveFolderUrl, formSubmissionId],
        },
      ]),
    {
      statement: "DELETE FROM response WHERE form_submission_id = ?",
      values: [formSubmissionId],
    },
    {
      statement: "DELETE FROM response_option WHERE form_submission_id = ?",
      values: [formSubmissionId],
    },
    {
      statement: "DELETE FROM response_geometry WHERE form_submission_id = ?",
      values: [formSubmissionId],
    },
    ...(submittedFormItemGeometries === undefined ?
      []
    : [
        {
          statement:
            "DELETE FROM form_item_geometry WHERE form_submission_id = ?",
          values: [formSubmissionId],
        },
      ]),
    ...prepareFormSubmissionInsertOperations({
      table: "response",
      columns: [
        "user_id",
        "form_submission_id",
        "question_id",
        "response",
        "created_at",
        "updated_at",
      ],
      rows: responseRows,
    }),
    ...prepareFormSubmissionInsertOperations({
      table: "response_option",
      columns: [
        "user_id",
        "form_submission_id",
        "question_id",
        "option_id",
        "override_value",
        "created_at",
        "updated_at",
      ],
      rows: responseOptionRows,
    }),
    ...attachmentQuestionIds.map((questionId) => ({
      statement:
        "DELETE FROM attachment_response WHERE form_submission_id = ? AND question_id = ?",
      values: [formSubmissionId, questionId],
    })),
    ...prepareFormSubmissionInsertOperations({
      table: "attachment_response",
      columns: [
        "user_id",
        "form_submission_id",
        "question_id",
        "registered",
        "uploaded",
        "storage_link",
      ],
      rows: attachmentRows,
    }),
    ...prepareFormSubmissionInsertOperations({
      table: "response_geometry",
      columns: [
        "form_submission_id",
        "question_id",
        "geometry",
        "description",
        "created_at",
        "updated_at",
      ],
      rows: geometryRows,
    }),
    ...prepareFormSubmissionInsertOperations({
      table: "form_item_geometry",
      columns: [
        "form_item_id",
        "form_submission_id",
        "geometry",
        "description",
        "active",
        "created_at",
        "updated_at",
      ],
      rows: formItemGeometryRows,
    }),
  ];
};

export {
  getAdminSQLiteFormSubmissionCreateOperation,
  getAdminSQLiteFormSubmissionData,
  getAdminSQLiteFormSubmissionUpdateOperations,
};
