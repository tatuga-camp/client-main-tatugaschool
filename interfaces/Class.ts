export interface Classroom {
  id: string;
  createAt: Date;
  updateAt: Date;
  title: string;
  level: string;
  description?: string;
  isAchieved: boolean;
  /** Students can't change their name, photo or password. Unset: see utils/profileLock. */
  isProfileLocked?: boolean | null;
  order: number | undefined;
  userId: string | undefined | null;
  schoolId: string;
}
