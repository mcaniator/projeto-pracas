import {
  responseFormGeometrySchema,
  serializedFormValuesSchema,
} from "@/lib/types/formSubmission/responseFormTypes";
import { z } from "zod";

export const assessmentDraftSchema = z.object({
  id: z.coerce.number(),
  userId: z.string(),
  username: z.string(),
  savedUpdatedAt: z.coerce.date(),
  draftUpdatedAt: z.coerce.date(),
  isFinalized: z.boolean(),
  startDate: z.coerce.date(),
  endDate: z.coerce.date().nullable(),
  formSubmission: z
    .object({ driveFolderUrl: z.string().nullable() })
    .optional(),
  driveFolderUrl: z.string().nullable().optional(),
  responseFormValues: serializedFormValuesSchema,
  geometries: z.array(responseFormGeometrySchema),
});

export type AssessmentDraft = z.infer<typeof assessmentDraftSchema>;
