import {
  activityDetailResponseSchema,
  activityListResponseSchema,
  type CourseAction,
  type CreateActivityInput,
  gradingDetailResponseSchema,
  gradingListResponseSchema,
  projectListResponseSchema,
  projectSubmissionResponseSchema,
  type ReviewBody,
  type SaveActivityBody,
  type SubmitProjectBody,
  teacherActivitiesResponseSchema,
  teacherActivityResponseSchema,
} from "@thayquyt/contracts";
import { type Method, orNull, request } from "./api.ts";
import { authorized } from "./session.ts";

export const scratch = {
  list: (query: URLSearchParams, signal?: AbortSignal) =>
    request(`/scratch/activities?${query}`, activityListResponseSchema, { signal }),
  /** null khi bài không tồn tại hoặc chưa xuất bản. */
  activity: async (slug: string, signal?: AbortSignal) => {
    const path = `/scratch/activities/${encodeURIComponent(slug)}`;
    return (await orNull(request(path, activityDetailResponseSchema, { signal })))?.data ?? null;
  },
  submit: async (activityId: string, body: SubmitProjectBody) => {
    const path = `/scratch/activities/${activityId}/submissions`;
    const options = { method: "POST", body } as const;
    return (await authorized(path, projectSubmissionResponseSchema, options)).data;
  },
  mine: (query: URLSearchParams) =>
    authorized(`/me/scratch-submissions?${query}`, projectListResponseSchema, { method: "GET" }),
};

const activity = async (method: Method, path: string, body?: unknown) =>
  (
    await authorized(`/teacher/scratch/activities${path}`, teacherActivityResponseSchema, {
      method,
      body,
    })
  ).data;

export const scratchBench = {
  list: async () =>
    (
      await authorized("/teacher/scratch/activities", teacherActivitiesResponseSchema, {
        method: "GET",
      })
    ).data,
  create: (body: CreateActivityInput) => activity("POST", "", body),
  get: (id: string) => activity("GET", `/${id}`),
  save: (id: string, body: SaveActivityBody) => activity("PUT", `/${id}`, body),
  transition: (id: string, action: CourseAction, note?: string) =>
    activity("POST", `/${id}/transition`, { action, note }),
};

const SUBMISSIONS = "/teacher/scratch/submissions";
export const grading = {
  list: (query: URLSearchParams) =>
    authorized(`${SUBMISSIONS}?${query}`, gradingListResponseSchema, { method: "GET" }),
  /** null khi không có hoặc không phải bài mình ra đề. */
  get: async (id: string) => {
    const path = `${SUBMISSIONS}/${encodeURIComponent(id)}`;
    const reply = authorized(path, gradingDetailResponseSchema, { method: "GET" });
    return (await orNull(reply))?.data ?? null;
  },
  review: async (id: string, body: ReviewBody) => {
    const options = { method: "POST", body } as const;
    const path = `${SUBMISSIONS}/${id}/review`;
    return (await authorized(path, gradingDetailResponseSchema, options)).data;
  },
};
