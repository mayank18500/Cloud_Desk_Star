import Course from "../models/Course.js";

const hasTextIndex = (index = {}) => Object.values(index.key || {}).includes("text");

export const isLegacyCourseTextIndexError = (error) =>
  /language override unsupported/i.test(error?.message || "");

export async function repairLegacyCourseTextIndex() {
  let indexes = [];
  try {
    indexes = await Course.collection.indexes();
  } catch (error) {
    const isMissingCollection =
      error?.code === 26 ||
      error?.codeName === "NamespaceNotFound" ||
      /ns does not exist/i.test(error?.message || "");
    if (!isMissingCollection) {
      throw error;
    }
  }

  const legacyTextIndexes = indexes.filter(
    (index) => hasTextIndex(index) && index.language_override !== "searchLanguage",
  );

  for (const index of legacyTextIndexes) {
    if (index.name) {
      await Course.collection.dropIndex(index.name);
    }
  }

  await Course.syncIndexes();
}

export async function withCourseWriteRepair(operation) {
  try {
    return await operation();
  } catch (error) {
    if (!isLegacyCourseTextIndexError(error)) {
      throw error;
    }

    await repairLegacyCourseTextIndex();
    return operation();
  }
}

export async function createCourseWithRepair(payload) {
  return withCourseWriteRepair(() => Course.create(payload));
}

export async function saveCourseWithRepair(course) {
  return withCourseWriteRepair(() => course.save());
}
