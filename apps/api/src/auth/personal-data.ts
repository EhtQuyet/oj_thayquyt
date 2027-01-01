import { type Database, schema } from "@thayquyt/db";
import { and, asc, eq, inArray, or, sql } from "drizzle-orm";
import { loadMe } from "./me.ts";

const {
  assignmentAnswers,
  assignmentGrades,
  assignmentItems,
  assignments,
  assistantUsage,
  attempts,
  attendance,
  auditLogs,
  classroomMembers,
  classrooms,
  classroomSchedules,
  commentReports,
  comments,
  contestParticipants,
  contests,
  courses,
  enrollments,
  coinTransactions,
  exams,
  gameRounds,
  journeyLevels,
  journeyRuns,
  questionAwards,
  questionChecks,
  questionReviews,
  quizzes,
  lessonProgress,
  lessons,
  mediaAssets,
  notifications,
  outboxEvents,
  papers,
  petItems,
  pets,
  postLikes,
  posts,
  problems,
  ratingChanges,
  refreshSessions,
  scratchActivities,
  scratchSubmissions,
  slipComments,
  studentProfiles,
  submissions,
  submissionTestResults,
  teacherProfiles,
  trials,
  userActionTokens,
  userRoles,
  users,
  xpTransactions,
} = schema;

/**
 * Mọi thứ ThayQuyt giữ về một người, để chính người đó tải về.
 * Điểm bài thi và trắc nghiệm không nằm ở đây, vì có thể chưa tới lúc công bố; trang của bài hiện khi được phép.
 */
export async function personalData(db: Database, userId: string) {
  const mine = <T extends { userId: typeof submissions.userId }>(table: T) =>
    eq(table.userId, userId);
  const [
    me,
    [account],
    learning,
    courseList,
    code,
    projects,
    answers,
    graded,
    taken,
    rooms,
    xp,
    notes,
    asked,
    presence,
    contestList,
    ratings,
    written,
    liked,
    trialList,
    reviewList,
    slipList,
    gameList,
    journeyList,
    petList,
    coinList,
    reportList,
    checkList,
  ] = await Promise.all([
    loadMe(db, null, userId),
    db
      .select({
        createdAt: users.createdAt,
        lastLoginAt: users.lastLoginAt,
        emailVerifiedAt: users.emailVerifiedAt,
        emailNotices: users.emailNotices,
        googleLinked: sql<boolean>`${users.googleSubject} is not null`,
        ageGroup: studentProfiles.ageGroup,
        birthYear: studentProfiles.birthYear,
        cppPlacement: studentProfiles.cppPlacement,
      })
      .from(users)
      .leftJoin(studentProfiles, eq(studentProfiles.userId, users.id))
      .where(eq(users.id, userId)),
    db
      .select({
        lesson: lessons.title,
        status: lessonProgress.status,
        startedAt: lessonProgress.startedAt,
        completedAt: lessonProgress.completedAt,
      })
      .from(lessonProgress)
      .innerJoin(lessons, eq(lessons.id, lessonProgress.lessonId))
      .where(eq(lessonProgress.userId, userId))
      .orderBy(asc(lessonProgress.startedAt)),
    db
      .select({
        course: courses.title,
        enrolledAt: enrollments.enrolledAt,
        completedAt: enrollments.completedAt,
      })
      .from(enrollments)
      .innerJoin(courses, eq(courses.id, enrollments.courseId))
      .where(eq(enrollments.userId, userId)),
    db
      .select({
        problem: problems.title,
        inExam: submissions.examAttemptId,
        contest: contests.title,
        trialId: submissions.trialId,
        language: submissions.languageCode,
        submittedAt: submissions.submittedAt,
        verdict: submissions.verdict,
        score: submissions.score,
        sourceCode: submissions.sourceCode,
      })
      .from(submissions)
      .innerJoin(problems, eq(problems.id, submissions.problemId))
      .leftJoin(contests, eq(contests.id, submissions.contestId))
      .where(mine(submissions))
      .orderBy(asc(submissions.submittedAt)),
    db
      .select({
        activity: scratchActivities.title,
        projectUrl: scratchSubmissions.projectUrl,
        file: mediaAssets.originalName,
        note: scratchSubmissions.note,
        submittedAt: scratchSubmissions.submittedAt,
        score: scratchSubmissions.score,
        feedback: scratchSubmissions.feedback,
      })
      .from(scratchSubmissions)
      .innerJoin(scratchActivities, eq(scratchActivities.id, scratchSubmissions.activityId))
      .leftJoin(mediaAssets, eq(mediaAssets.id, scratchSubmissions.assetId))
      .where(eq(scratchSubmissions.userId, userId))
      .orderBy(asc(scratchSubmissions.submittedAt)),
    db
      .select({
        question: assignmentItems.prompt,
        content: assignmentAnswers.content,
        submittedAt: assignmentAnswers.submittedAt,
      })
      .from(assignmentAnswers)
      .innerJoin(assignmentItems, eq(assignmentItems.id, assignmentAnswers.assignmentItemId))
      .where(eq(assignmentAnswers.userId, userId))
      .orderBy(asc(assignmentAnswers.submittedAt)),
    db
      .select({
        assignment: assignments.title,
        score: assignmentGrades.score,
        feedback: assignmentGrades.feedback,
        gradedAt: assignmentGrades.gradedAt,
      })
      .from(assignmentGrades)
      .innerJoin(assignmentItems, eq(assignmentItems.id, assignmentGrades.assignmentItemId))
      .innerJoin(assignments, eq(assignments.id, assignmentItems.assignmentId))
      .where(eq(assignmentGrades.userId, userId)),
    db
      .select({
        exam: exams.title,
        practice: quizzes.title,
        startedAt: attempts.startedAt,
        submittedAt: attempts.submittedAt,
        answers: attempts.answersJson,
        essayGrades: attempts.gradesJson,
        // Ảnh chụp bài tự luận: tên tệp em đã gửi.
        essayFiles: sql<
          string[]
        >`(select coalesce(array_agg(m.original_name), '{}') from ${mediaAssets} m where m.owner_id = ${attempts.userId} and m.purpose = 'essay' and position(m.id::text in ${attempts.answersJson}::text) > 0)`,
      })
      .from(attempts)
      .leftJoin(exams, eq(exams.id, attempts.examId))
      .leftJoin(quizzes, eq(quizzes.id, attempts.practiceQuizId))
      .where(eq(attempts.userId, userId))
      .orderBy(asc(attempts.startedAt)),
    db
      .select({
        classroom: classrooms.name,
        status: classroomMembers.status,
        joinedAt: classroomMembers.joinedAt,
      })
      .from(classroomMembers)
      .innerJoin(classrooms, eq(classrooms.id, classroomMembers.classroomId))
      .where(eq(classroomMembers.userId, userId)),
    db
      .select({
        points: xpTransactions.points,
        reason: xpTransactions.reason,
        createdAt: xpTransactions.createdAt,
      })
      .from(xpTransactions)
      .where(eq(xpTransactions.userId, userId))
      .orderBy(asc(xpTransactions.createdAt)),
    db
      .select({
        title: notifications.title,
        body: notifications.body,
        createdAt: notifications.createdAt,
      })
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(asc(notifications.createdAt)),
    db
      .select({ day: assistantUsage.day, questions: assistantUsage.questions })
      .from(assistantUsage)
      .where(eq(assistantUsage.userId, userId))
      .orderBy(asc(assistantUsage.day)),
    db
      .select({
        classroom: classrooms.name,
        session: classroomSchedules.title,
        startsAt: classroomSchedules.startsAt,
        status: attendance.status,
      })
      .from(attendance)
      .innerJoin(classroomSchedules, eq(classroomSchedules.id, attendance.scheduleId))
      .innerJoin(classrooms, eq(classrooms.id, classroomSchedules.classroomId))
      .where(eq(attendance.userId, userId))
      .orderBy(asc(classroomSchedules.startsAt)),
    db
      .select({ contest: contests.title, joinedAt: contestParticipants.joinedAt })
      .from(contestParticipants)
      .innerJoin(contests, eq(contests.id, contestParticipants.contestId))
      .where(eq(contestParticipants.userId, userId))
      .orderBy(asc(contestParticipants.joinedAt)),
    db
      .select({
        contest: contests.title,
        rank: ratingChanges.rank,
        before: ratingChanges.before,
        after: ratingChanges.after,
      })
      .from(ratingChanges)
      .innerJoin(contests, eq(contests.id, ratingChanges.contestId))
      .where(eq(ratingChanges.userId, userId))
      .orderBy(asc(ratingChanges.createdAt)),
    db
      .select({
        body: comments.body,
        createdAt: comments.createdAt,
        removedAt: comments.removedAt,
      })
      .from(comments)
      .where(eq(comments.userId, userId))
      .orderBy(asc(comments.createdAt)),
    db
      .select({ post: posts.title, createdAt: postLikes.createdAt })
      .from(postLikes)
      .innerJoin(posts, eq(posts.id, postLikes.postId))
      .where(eq(postLikes.userId, userId))
      .orderBy(asc(postLikes.createdAt)),
    db
      .select({
        id: trials.id,
        paper: papers.title,
        startedAt: trials.startedAt,
        deadlineAt: trials.deadlineAt,
        finishedAt: trials.finishedAt,
      })
      .from(trials)
      .innerJoin(papers, eq(papers.id, trials.paperId))
      .where(eq(trials.userId, userId))
      .orderBy(asc(trials.startedAt)),
    db
      .select({
        question: sql<string>`(select q->>'prompt' from jsonb_array_elements(${attempts.questionsJson}) q where q->>'id' = ${questionReviews.questionId}::text)`,
        subject: questionReviews.subject,
        rightInARow: questionReviews.step,
        dueOn: questionReviews.dueOn,
        answeredAt: questionReviews.answeredAt,
      })
      .from(questionReviews)
      .innerJoin(attempts, eq(attempts.id, questionReviews.attemptId))
      .where(eq(questionReviews.userId, userId))
      .orderBy(asc(questionReviews.answeredAt)),
    db
      .select({
        classroom: classrooms.name,
        month: slipComments.month,
        comment: slipComments.comment,
      })
      .from(slipComments)
      .innerJoin(classrooms, eq(classrooms.id, slipComments.classroomId))
      .where(eq(slipComments.userId, userId))
      .orderBy(asc(slipComments.month)),
    db
      .select({
        game: gameRounds.game,
        subject: gameRounds.subject,
        grade: gameRounds.grade,
        items: gameRounds.itemsJson,
        answers: gameRounds.answersJson,
        startedAt: gameRounds.startedAt,
        finishedAt: gameRounds.finishedAt,
      })
      .from(gameRounds)
      .where(eq(gameRounds.userId, userId))
      .orderBy(asc(gameRounds.startedAt)),
    db
      .select({
        level: journeyLevels.title,
        questions: journeyRuns.questionsJson,
        progress: journeyRuns.stateJson,
        stars: journeyRuns.stars,
        startedAt: journeyRuns.startedAt,
        finishedAt: journeyRuns.finishedAt,
      })
      .from(journeyRuns)
      .innerJoin(journeyLevels, eq(journeyLevels.id, journeyRuns.levelId))
      .where(eq(journeyRuns.userId, userId))
      .orderBy(asc(journeyRuns.startedAt)),
    db
      .select({
        species: pets.species,
        name: pets.name,
        growth: pets.growth,
        createdAt: pets.createdAt,
      })
      .from(pets)
      .where(eq(pets.userId, userId)),
    db
      .select({
        amount: coinTransactions.amount,
        reason: coinTransactions.reason,
        createdAt: coinTransactions.createdAt,
      })
      .from(coinTransactions)
      .where(eq(coinTransactions.userId, userId))
      .orderBy(asc(coinTransactions.createdAt)),
    db
      .select({
        reason: commentReports.reason,
        note: commentReports.note,
        createdAt: commentReports.createdAt,
      })
      .from(commentReports)
      .where(eq(commentReports.userId, userId))
      .orderBy(asc(commentReports.createdAt)),
    db
      .select({ quiz: quizzes.title, createdAt: questionChecks.createdAt })
      .from(questionChecks)
      .innerJoin(quizzes, eq(quizzes.id, questionChecks.quizId))
      .where(eq(questionChecks.userId, userId))
      .orderBy(asc(questionChecks.createdAt)),
  ]);
  const { id, email, displayName, roles, student } = me;
  return {
    createdAt: new Date(),
    account: { id, email, displayName, roles, ...account },
    student,
    courses: courseList,
    lessons: learning,
    classrooms: rooms,
    submissions: code.map(({ inExam, verdict, score, ...rest }) =>
      inExam ? { ...rest, inExam: true } : { ...rest, verdict, score },
    ),
    scratchProjects: projects,
    writtenAnswers: answers,
    grades: graded,
    quizzesAndExams: taken,
    contests: contestList,
    xp,
    notifications: notes,
    assistantQuestions: asked,
    attendance: presence,
    ratings,
    comments: written,
    likedPosts: liked,
    trials: trialList,
    questionReviews: reviewList,
    monthlyComments: slipList,
    games: gameList,
    journey: journeyList,
    pets: petList,
    coins: coinList,
    commentReports: reportList,
    questionChecks: checkList,
  };
}

/**
 * Xoá mọi thứ gắn với một người. Dòng tài khoản ở lại dưới dạng vô danh,
 * vì nhật ký và nội dung người đó từng soạn còn trỏ tới.
 */
export async function eraseUser(tx: Database, userId: string) {
  const ownSubmissions = tx
    .select({ id: submissions.id })
    .from(submissions)
    .where(eq(submissions.userId, userId));
  await tx
    .delete(submissionTestResults)
    .where(inArray(submissionTestResults.submissionId, ownSubmissions));
  // Bài nộp trỏ tới lượt thi nên phải đi trước.
  for (const table of [
    submissions,
    scratchSubmissions,
    ratingChanges,
    contestParticipants,
    trials,
    postLikes,
    commentReports,
    comments,
    questionReviews,
    questionChecks,
    gameRounds,
    journeyRuns,
    pets,
    petItems,
    coinTransactions,
    attempts,
    attendance,
    slipComments,
    assignmentAnswers,
    assignmentGrades,
    assistantUsage,
    classroomMembers,
    lessonProgress,
    enrollments,
    notifications,
    xpTransactions,
    questionAwards,
    userActionTokens,
    refreshSessions,
    userRoles,
    studentProfiles,
    teacherProfiles,
  ]) {
    await tx.delete(table).where(eq(table.userId, userId));
  }
  await tx
    .delete(outboxEvents)
    .where(and(eq(outboxEvents.aggregateType, "user"), eq(outboxEvents.aggregateId, userId)));
  // Tệp trong kho được xoá ngay sau đó bằng purgeFiles, hỏng thì db:clean làm lại.
  await tx
    .update(mediaAssets)
    .set({ removedAt: new Date(), originalName: "" })
    .where(eq(mediaAssets.ownerId, userId));
  // Nhật ký giữ lại việc đã làm, bỏ phần nội dung có thể nhận ra người.
  await tx
    .update(auditLogs)
    .set({ beforeJson: null, afterJson: null })
    .where(
      and(
        eq(auditLogs.resourceType, "user"),
        eq(auditLogs.resourceId, userId),
        or(eq(auditLogs.action, "user.clear_nickname"), eq(auditLogs.action, "user.adjust_xp")),
      ),
    );
  await tx
    .update(users)
    .set({
      email: `da-xoa-${userId}@thayquyt.invalid`,
      username: null,
      homeClassroomId: null,
      mustChangePassword: false,
      displayName: "Tài khoản đã xoá",
      avatarUrl: null,
      avatarId: null,
      passwordHash: null,
      googleSubject: null,
      emailVerifiedAt: null,
      lastLoginAt: null,
      status: "deleted",
    })
    .where(eq(users.id, userId));
}
