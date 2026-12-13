// Seed for topic 1, "Your first subject": a ready-made school on the Free
// plan with one demo teacher and nothing else.
//
// Free-plan limits a new school gets from the server (checked 2026-12-02):
//   limitSchoolMember   2
//   limitClassNumber    3
//   limitSubjectNumber  3
//   limitTotalStorage   16106127360  (15 GB)
// Sources: the School model defaults in
// servers/server-main-tatugaschool/prisma/schema.prisma (createSchool sets only
// plan "FREE" and takes the rest from those defaults) and upgradePlanFree in
// src/school/school.service.ts, which writes the same four numbers.
// Topic 1 needs one classroom, one subject and at most 11 students, so it fits.
// (Students per classroom are capped by a separate abuse limit, not the plan.)

import { mascotAvatarUrl } from "../../utils/mascot";
import {
  Language,
  MemberOnSchool,
  School,
  Student,
  User,
} from "../../interfaces";
import { defaultBlurHash } from "../../data/defaultBlurHash";
import { newDemoId } from "../ids";
import { DEMO_STORE_VERSION, DemoStore, emptyTopicLists } from "../store";

const FREE_PLAN_LIMITS = {
  limitSchoolMember: 2,
  limitClassNumber: 3,
  limitSubjectNumber: 3,
  limitTotalStorage: 16106127360,
};

// The same default pictures the server hands a student created without a photo.
const avatar = mascotAvatarUrl;

// The API sends dates as ISO strings even though the interfaces say Date.
// The demo does the same, so a seed and its reloaded JSON copy are identical.
function timestamp(): Date {
  return new Date().toISOString() as unknown as Date;
}

const TEXT = {
  en: {
    schoolTitle: "Tatuga Demo School",
    schoolDescription: "A sample school for trying Tatuga School.",
    country: "Thailand",
    city: "Bangkok",
    // Street only: the school header prints address, city and country in a row.
    address: "123 Demo Road",
    teacherFirstName: "Demo",
    teacherLastName: "Teacher",
  },
  th: {
    schoolTitle: "สาธิต Tatuga",
    schoolDescription: "โรงเรียนตัวอย่างสำหรับทดลองใช้ Tatuga School",
    country: "Thailand",
    city: "กรุงเทพมหานคร",
    address: "123 ถนนสาธิต",
    teacherFirstName: "ครู",
    teacherLastName: "สาธิต",
  },
} satisfies Record<Language, Record<string, string>>;

// Not a real mailbox, and nothing is ever sent to it.
const DEMO_EMAIL = "demo-teacher@example.com";

export function seedFirstSubject(language: "en" | "th"): DemoStore {
  const text = TEXT[language];
  const now = timestamp();
  const userId = newDemoId();
  const schoolId = newDemoId();
  const photo = avatar(16);

  const user: User = {
    id: userId,
    createAt: now,
    updateAt: now,
    firstName: text.teacherFirstName,
    lastName: text.teacherLastName,
    email: DEMO_EMAIL,
    phone: "",
    photo,
    blurHash: defaultBlurHash,
    role: "USER",
    isVerifyEmail: true,
    lastActiveAt: now,
    isResetPassword: false,
    provider: "LOCAL",
    isDeleted: false,
    language,
    favoritSchool: schoolId,
  };

  const school: School = {
    id: schoolId,
    createAt: now,
    updateAt: now,
    title: text.schoolTitle,
    description: text.schoolDescription,
    country: text.country,
    city: text.city,
    address: text.address,
    zipCode: "10200",
    logo: photo,
    blurHash: defaultBlurHash,
    phoneNumber: "",
    plan: "FREE",
    isDeleted: false,
    stripe_customer_id: "",
    billingManagerId: userId,
    totalStorage: 0,
    ...FREE_PLAN_LIMITS,
  };

  // The server adds the creator of a school as an accepted admin.
  const member: MemberOnSchool = {
    id: newDemoId(),
    createAt: now,
    updateAt: now,
    status: "ACCEPT",
    role: "ADMIN",
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    blurHash: defaultBlurHash,
    photo: user.photo,
    phone: user.phone,
    userId,
    schoolId,
    invitationToken: null,
    invitationTokenExpiresAt: null,
  };

  return {
    version: DEMO_STORE_VERSION,
    topic: "first-subject",
    language,
    user,
    school,
    members: [member],
    classrooms: [],
    students: [],
    subjects: [],
    studentOnSubjects: [],
    teacherOnSubjects: [],
    scoreOnSubjects: [],
    attendanceTables: [],
    grades: [],
    ...emptyTopicLists(),
  };
}

type SampleName = { title: string; firstName: string; lastName: string };

const SAMPLE_NAMES: Record<Language, SampleName[]> = {
  en: [
    { title: "Mr.", firstName: "Liam", lastName: "Carter" },
    { title: "Ms.", firstName: "Olivia", lastName: "Bennett" },
    { title: "Mr.", firstName: "Noah", lastName: "Hughes" },
    { title: "Ms.", firstName: "Emma", lastName: "Foster" },
    { title: "Mr.", firstName: "Ethan", lastName: "Brooks" },
    { title: "Ms.", firstName: "Ava", lastName: "Morgan" },
    { title: "Mr.", firstName: "Lucas", lastName: "Reed" },
    { title: "Ms.", firstName: "Mia", lastName: "Parker" },
    { title: "Mr.", firstName: "Mason", lastName: "Hayes" },
    { title: "Ms.", firstName: "Sophia", lastName: "Turner" },
  ],
  th: [
    { title: "ด.ช.", firstName: "กิตติพงศ์", lastName: "ใจดี" },
    { title: "ด.ญ.", firstName: "กมลชนก", lastName: "รักเรียน" },
    { title: "ด.ช.", firstName: "ธนกฤต", lastName: "สุขสวัสดิ์" },
    { title: "ด.ญ.", firstName: "ณัฐธิดา", lastName: "แสงทอง" },
    { title: "ด.ช.", firstName: "ปัณณวัฒน์", lastName: "ศรีสุข" },
    { title: "ด.ญ.", firstName: "พิมพ์ชนก", lastName: "บุญมา" },
    { title: "ด.ช.", firstName: "ภูมิพัฒน์", lastName: "ทองดี" },
    { title: "ด.ญ.", firstName: "วรินทร", lastName: "มีสุข" },
    { title: "ด.ช.", firstName: "ศุภกร", lastName: "พรหมมา" },
    { title: "ด.ญ.", firstName: "อริสา", lastName: "วงศ์ใหญ่" },
  ],
};

/** Exactly 10 students, numbered "1" to "10", with names in the given language. */
export function sampleStudents(
  language: "en" | "th",
  classId: string,
  schoolId: string,
): Student[] {
  const now = timestamp();
  return SAMPLE_NAMES[language].map((name, index) => ({
    id: newDemoId(),
    createAt: now,
    updateAt: now,
    title: name.title,
    firstName: name.firstName,
    lastName: name.lastName,
    photo: avatar(index + 1),
    blurHash: defaultBlurHash,
    number: String(index + 1),
    schoolId,
    classId,
  }));
}
