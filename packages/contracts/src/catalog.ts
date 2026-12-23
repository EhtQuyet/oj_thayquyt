import { z } from "zod";

export const educationLevelSchema = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
});
export type EducationLevel = z.infer<typeof educationLevelSchema>;

export const educationLevelsResponseSchema = z.object({ data: z.array(educationLevelSchema) });
