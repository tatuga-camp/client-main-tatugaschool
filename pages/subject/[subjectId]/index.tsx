import { useMutation, useQueryClient } from "@tanstack/react-query";
import { GetServerSideProps } from "next";
import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";
import { Toast } from "primereact/toast";
import React, { useCallback, useEffect, useState } from "react";
import { CiCircleInfo } from "react-icons/ci";
import { IoQrCode } from "react-icons/io5";
import { MdLock, MdMenu } from "react-icons/md";
import { SlPicture } from "react-icons/sl";
import Swal from "sweetalert2";
import DefaultLayout from "../../../components/layout/DefaultLayout";
import PopupLayout from "../../../components/layout/PopupLayout";
import SubjectLayout from "../../../components/layout/SubjectLayout";
import ListMemberCircle from "../../../components/member/ListMemberCircle";
import Attendance from "../../../components/subject/Attendance";
import BingoGenerator from "../../../components/subject/BingoGenerator";
import AttendanceChecker from "../../../components/subject/AttendanceChecker";
import AttendanceQRcode from "../../../components/subject/AttendanceQRcode";
import Classwork from "../../../components/subject/Classworks";
import { ListMenuFooter } from "../../../components/subject/FooterSubject";
import Grade from "../../../components/subject/Grade";
import InviteTeacher from "../../../components/subject/InviteTeacher";
import NoisyDetector from "../../../components/subject/NoisyDetector";
import PopUpStudent from "../../../components/subject/PopUpStudent";
import QRCode from "../../../components/subject/QRCode";
import QRCodeGenerator from "../../../components/subject/QRCodeGenerator";
import Setting from "../../../components/subject/Setting";
import SilderPicker from "../../../components/subject/SilderPicker";
import StopWatch from "../../../components/subject/StopWatch";
import StudentCardPicker from "../../../components/subject/StudentCardPicker";
import WheelPicker from "../../../components/subject/WheelPicker";
import TreasurePicker from "../../../components/subject/TreasurePicker";
import FacePicker from "../../../components/subject/FacePicker";
import Subject from "../../../components/subject/Subject";
import { defaultBlurHash, MenuSubject } from "../../../data";
import {
  subjectDataLanguage,
  subjectUiLanguage,
} from "../../../data/languages";
import { useSound } from "../../../hook";
import useClickOutside from "../../../hook/useClickOutside";
import {
  ErrorMessages,
  Language,
  LineGroupOnSubject,
  StudentOnSubject,
} from "../../../interfaces";
import {
  fullGradeLabel,
  shortGradeLabel,
  splitLevel,
} from "../../../utils/classLevel";
import {
  useGetClassroom,
  useGetLanguage,
  useGetLineGroups,
  useGetSchool,
  useGetStudentOnSubject,
  useGetSubject,
  useGetTeacherOnSubject,
} from "../../../react-query";
import {
  getSignedURLTeacherService,
  RequestUpdateSubjectService,
  UpdateSubjectService,
  UploadSignURLService,
} from "../../../services";
import {
  decodeBlurhashToCanvas,
  generateBlurHash,
  localStorageGetRemoveRandomStudents,
} from "../../../utils";
import { isSubjectArchived } from "../../../utils/subjectArchive";
import {
  browserSessionStorage,
  dismissLineGroup,
  nextPendingLineGroup,
  readDismissedLineGroups,
  shouldResetLineConnect,
  subjectLinePopup,
  toggleLineConnect,
  verifiedLineGroups,
  writeDismissedLineGroups,
} from "../../../utils/lineGroup";
import VerifyConnectLine from "../../../components/subject/VerifyConnectLine";
import { FaCheck, FaLine } from "react-icons/fa6";
import QrCodeLineConnect from "../../../components/subject/QrCodeLineConnect";
import WordCloudPanel from "../../../components/subject/word-cloud/WordCloudPanel";
// One empty list reused on every render, so a tool that memoises on the student
// list does not see a "new" list each time.
const NO_STUDENTS: StudentOnSubject[] = [];

type Props = {
  subjectId: string;
};

function classroomFullLevel(level: string, language: Language) {
  const { grade, room } = splitLevel(level);
  if (!grade) return "";
  return `${fullGradeLabel(grade, language)}${room ? `/${room}` : ""}`;
}

function Index({ subjectId }: Props) {
  const toast = React.useRef<Toast>(null);
  const queryClient = useQueryClient();
  const ding = useSound("/sounds/ding.mp3");
  const language = useGetLanguage();
  const lang = language.data ?? "en";
  const router = useRouter();
  const subject = useGetSubject({
    subjectId: subjectId,
  });
  const archived = isSubjectArchived(subject.data);
  const school = useGetSchool({
    schoolId: subject.data?.schoolId ?? "",
  });
  const classroom = useGetClassroom({
    classId: subject.data?.classId ?? "",
    enabled: !!subject.data?.classId,
  });
  const studentOnSubjects = useGetStudentOnSubject({
    subjectId: subjectId,
  });
  const divRef = React.useRef<HTMLDivElement>(null);
  const teacherOnSubjects = useGetTeacherOnSubject({
    subjectId: subjectId,
  });
  const [randomStudents, setRandomStudents] = React.useState<
    StudentOnSubject[]
  >([]);

  const selectMenu = (router.query.menu as MenuSubject) || "Subject";
  const [selectFooter, setSelectFooter] =
    React.useState<ListMenuFooter>("EMTY");
  const [selectStudent, setSelectStudent] =
    React.useState<StudentOnSubject | null>(null);
  const [triggerInviteTeacher, setTriggerInviteTeacher] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [triggerQRCode, setTriggerQRCode] = React.useState(false);
  const [triggerLineConnect, setTriggerLineConnect] = React.useState(false);
  const lineGroups = useGetLineGroups(
    { subjectId },
    { refetchInterval: triggerLineConnect ? 15_000 : false },
  );
  // "Later" lasts for the browser session: the dismissals ("id:updateAt") start
  // from sessionStorage and every change is written back. The server render and
  // the first client render agree, because the link list has not loaded yet.
  // When the group asks again the link's updateAt changes, so it is offered
  // again.
  const [dismissedLineGroups, setDismissedLineGroups] = React.useState<
    string[]
  >(() => readDismissedLineGroups(browserSessionStorage()));
  const pendingLineGroup = nextPendingLineGroup(
    lineGroups.data,
    dismissedLineGroups,
  );
  const dismissPendingLineGroup = (
    link: Pick<LineGroupOnSubject, "id" | "updateAt">,
  ) => {
    const next = dismissLineGroup(dismissedLineGroups, link);
    if (next === dismissedLineGroups) return;
    setDismissedLineGroups(next);
    writeDismissedLineGroups(browserSessionStorage(), next);
  };
  // A pending link showed up while the QR popup was open: reset the popup's
  // open state so it does not return after Confirm / Deny / Later, and the
  // 15 s polling above stops. The same happens when the subject becomes
  // archived: no LINE popup is shown there at all.
  const resetLineConnect = shouldResetLineConnect(
    triggerLineConnect,
    pendingLineGroup,
    archived,
  );
  const linePopup = subjectLinePopup({
    archived,
    isConnectOpen: triggerLineConnect,
    pending: pendingLineGroup,
  });
  useEffect(() => {
    if (resetLineConnect) setTriggerLineConnect(false);
  }, [resetLineConnect]);

  const [triggerStopWatch, setTriggerStopWatch] = React.useState(false);
  const [isMenuVisible, setIsMenuVisible] = useState(false);
  useClickOutside(divRef, () => {
    setSelectStudent(null);
  });

  useEffect(() => {
    if (selectFooter === "StopWatch") {
      setTriggerStopWatch(true);
    } else {
      setTriggerStopWatch(false);
    }
  }, [selectFooter]);

  const updateSubject = useMutation({
    mutationKey: ["update-subject"],
    mutationFn: (input: RequestUpdateSubjectService) =>
      UpdateSubjectService(input),
    onSuccess(data, variables, context) {
      queryClient.setQueryData(["subject", { id: subjectId }], () => {
        return data;
      });
    },
  });

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    try {
      const file = e.target.files?.[0];
      if (!file) {
        throw new Error("File not found");
      }
      setLoading(true);
      const signURL = await getSignedURLTeacherService({
        fileName: file?.name,
        fileType: file?.type,
        schoolId: subject.data?.schoolId,
        fileSize: file.size,
      });

      const blurHash = await generateBlurHash(file);
      console.log(blurHash);
      await UploadSignURLService({
        file: file,
        signURL: signURL.signURL,
        contentType: file.type,
      });
      await updateSubject.mutateAsync({
        query: { subjectId: subjectId },
        body: {
          backgroundImage: signURL.originalURL,
          blurHash: blurHash,
        },
      });

      setLoading(false);
    } catch (error) {
      setLoading(false);
      console.log(error);
      let result = error as ErrorMessages;
      Swal.fire({
        title: result.error ? result.error : "Something Went Wrong",
        text: result.message.toString(),
        footer: result.statusCode
          ? "Code Error: " + result.statusCode?.toString()
          : "",
        icon: "error",
      });
    }
  };

  const title = `Subject ${subject.data?.title ?? "Loading..."}`;

  const handleCloseStopWatch = useCallback(() => {
    setTriggerStopWatch(false);
  }, []);

  useEffect(() => {
    if (studentOnSubjects.data) {
      const localStorageStudents = localStorageGetRemoveRandomStudents({
        subjectId: subjectId,
      });

      if (localStorageStudents?.length === 0 || !localStorageStudents) {
        const ids = studentOnSubjects.data.map((student) => {
          return { id: student.id };
        });

        setRandomStudents(studentOnSubjects.data);
      } else {
        const randomStudents = studentOnSubjects.data.filter((student) => {
          return !localStorageStudents.some((localStudent) => {
            return localStudent.id === student.id;
          });
        });
        setRandomStudents(randomStudents);
      }
    }
  }, [studentOnSubjects.data, selectFooter]);

  if (subject.error) {
    return (
      <DefaultLayout>
        <div className="flex h-screen flex-col items-center justify-center gap-3">
          <h1 className="text-4xl text-red-500">
            {subject.error?.message || "Something went wrong"}
          </h1>
          <button
            onClick={() => router.back()}
            className="w-40 rounded-2xl bg-primary-color px-4 py-2 text-white"
          >
            Back
          </button>
        </div>
      </DefaultLayout>
    );
  }
  return (
    <>
      <Head>
        <title>{title}</title>
      </Head>
      <Toast ref={toast} />
      {triggerStopWatch && <StopWatch onClose={handleCloseStopWatch} />}

      {selectFooter === "AttendanceQRCode" && !archived && (
        <PopupLayout onClose={() => setSelectFooter("EMTY")}>
          <AttendanceQRcode
            toast={toast}
            onClose={() => setSelectFooter("EMTY")}
            subjectId={subjectId}
          />
        </PopupLayout>
      )}
      {selectFooter === "NoisyDetector" && (
        <PopupLayout onClose={() => setSelectFooter("EMTY")}>
          <NoisyDetector onClose={() => setSelectFooter("EMTY")} />
        </PopupLayout>
      )}
      {selectFooter === "QRCodeGenerator" && (
        <PopupLayout onClose={() => setSelectFooter("EMTY")}>
          <QRCodeGenerator onClose={() => setSelectFooter("EMTY")} />
        </PopupLayout>
      )}
      {selectFooter === "Bingo" && (
        <PopupLayout onClose={() => setSelectFooter("EMTY")}>
          <BingoGenerator
            subjectId={subjectId}
            students={studentOnSubjects.data ?? NO_STUDENTS}
            onClose={() => setSelectFooter("EMTY")}
          />
        </PopupLayout>
      )}
      {selectFooter === "WordCloud" && (
        <PopupLayout onClose={() => setSelectFooter("EMTY")}>
          <WordCloudPanel
            subjectId={subjectId}
            onClose={() => setSelectFooter("EMTY")}
          />
        </PopupLayout>
      )}
      {selectFooter === "WheelOfName" && (
        <PopupLayout onClose={() => setSelectFooter("EMTY")}>
          <WheelPicker
            students={studentOnSubjects.data ?? []}
            toast={toast}
            subjectId={subjectId}
            onClose={() => setSelectFooter("EMTY")}
          />
        </PopupLayout>
      )}
      {selectFooter === "SlidePicker" && randomStudents && (
        <PopupLayout onClose={() => setSelectFooter("EMTY")}>
          <SilderPicker
            students={studentOnSubjects.data ?? []}
            toast={toast}
            subjectId={subjectId}
            onClose={() => setSelectFooter("EMTY")}
          />
        </PopupLayout>
      )}
      {selectFooter === "CardPicker" && randomStudents && (
        <PopupLayout onClose={() => setSelectFooter("EMTY")}>
          <StudentCardPicker
            toast={toast}
            onNominate={() => {}}
            students={studentOnSubjects.data ?? []}
            onClose={() => {
              setSelectFooter("EMTY");
            }}
            subjectId={subjectId}
          />
        </PopupLayout>
      )}
      {selectFooter === "TreasurePicker" && (
        <PopupLayout onClose={() => setSelectFooter("EMTY")}>
          <TreasurePicker
            students={studentOnSubjects.data ?? []}
            toast={toast}
            subjectId={subjectId}
            onClose={() => setSelectFooter("EMTY")}
          />
        </PopupLayout>
      )}
      {selectFooter === "FacePicker" && (
        <PopupLayout onClose={() => setSelectFooter("EMTY")}>
          <FacePicker
            onClose={() => {
              document.body.style.overflow = "auto";
              setSelectFooter("EMTY");
            }}
          />
        </PopupLayout>
      )}
      {selectFooter === "Attendance" && !archived && (
        <PopupLayout onClose={() => setSelectFooter("EMTY")}>
          <AttendanceChecker
            toast={toast}
            subjectId={subjectId}
            onClose={() => {
              document.body.style.overflow = "auto";
              setSelectFooter("EMTY");
            }}
          />
        </PopupLayout>
      )}
      {subject.data && triggerQRCode && (
        <PopupLayout onClose={() => setTriggerQRCode(false)}>
          <QRCode
            url={`${process.env.NEXT_PUBLIC_STUDENT_CLIENT_URL}/?subject_code=${subject.data?.code}`}
            code={subject.data?.code}
            setTriggerQRCode={setTriggerQRCode}
          />
        </PopupLayout>
      )}
      {subject.data && linePopup === "connect" && (
        <PopupLayout onClose={() => setTriggerLineConnect(false)}>
          <QrCodeLineConnect
            subjectId={subject.data.id}
            onClose={() => {
              setTriggerLineConnect(false);
            }}
          />
        </PopupLayout>
      )}
      {triggerInviteTeacher && subject.data && (
        <PopupLayout onClose={() => setTriggerInviteTeacher(false)}>
          <div className="rounded-2xl border">
            <InviteTeacher
              schoolId={subject.data?.schoolId}
              setTrigger={setTriggerInviteTeacher}
              subjectId={subjectId}
            />
          </div>
        </PopupLayout>
      )}
      {selectStudent && (
        <PopupLayout onClose={() => setSelectStudent(null)}>
          <PopUpStudent
            student={selectStudent}
            onClose={() => setSelectStudent(null)}
            toast={toast}
          />
        </PopupLayout>
      )}
      {subject.data && linePopup === "confirm" && pendingLineGroup && (
        <PopupLayout
          onClose={() => dismissPendingLineGroup(pendingLineGroup)}
        >
          <VerifyConnectLine
            key={pendingLineGroup.id}
            subjectId={subject.data.id}
            link={pendingLineGroup}
            onLater={() => dismissPendingLineGroup(pendingLineGroup)}
          />
        </PopupLayout>
      )}
      <SubjectLayout
        setSelectFooter={setSelectFooter}
        selectFooter={selectFooter}
        subjectId={subjectId}
      >
        <header className="mx-auto flex w-full items-center justify-center p-5 pb-10 md:max-w-screen-md lg:py-10 xl:max-w-screen-lg">
          <section
            className={`relative z-30 flex h-max min-h-72 w-full flex-col-reverse justify-between overflow-hidden p-5 shadow-inner md:aspect-[16/5] md:h-96 md:flex-row ${
              loading
                ? "animate-pulse bg-gray-500/50"
                : subject.data?.backgroundImage
                  ? ""
                  : subject.data?.isLocked === true || archived
                    ? "bg-gray-400/90"
                    : "gradient-bg"
            } lg:rounded-2xl`}
          >
            {subject.data?.backgroundImage && (
              <div
                className={`${subject.data.isLocked === true || archived ? "bg-gray-400/90" : ""} absolute bottom-0 left-0 right-0 top-0 -z-10 m-auto h-full w-full`}
              ></div>
            )}
            {subject.data?.backgroundImage && (
              <Image
                src={subject.data?.backgroundImage}
                fill
                quality={60}
                sizes="100vw"
                placeholder="blur"
                blurDataURL={decodeBlurhashToCanvas(
                  subject.data?.blurHash ?? defaultBlurHash,
                )}
                alt="background"
                className="-z-20 object-cover"
              />
            )}
            <div className="flex min-w-0 flex-col justify-end gap-1">
              <h1 className="line-clamp-2 w-full text-lg font-semibold text-white [text-shadow:-1px_-1px_0_#000,1px_-1px_0_#000,-1px_1px_0_#000,1px_1px_0_#000] lg:w-8/12">
                {subject.data ? subject.data?.title : "Loading..."}
              </h1>
              <p className="line-clamp-2 w-full text-lg font-bold text-white [text-shadow:-1px_-1px_0_#000,1px_-1px_0_#000,-1px_1px_0_#000,1px_1px_0_#000] lg:w-11/12">
                {subject.data ? subject.data?.description : "Loading..."}
              </p>
              {classroom.data ? (
                <Link
                  href={`/classroom/${classroom.data.id}`}
                  title={[
                    classroomFullLevel(classroom.data.level, lang),
                    classroom.data.title,
                    classroom.data.description,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  className="mb-1 flex w-max min-w-0 max-w-full items-center gap-2.5 rounded-2xl bg-white/90 py-1.5 pl-1.5 pr-3 text-icon-color shadow-sm backdrop-blur transition hover:bg-white lg:max-w-md"
                >
                  <span className="max-w-40 shrink-0 truncate rounded-xl bg-primary-color/10 px-2 py-1 text-xs font-bold text-primary-color xl:max-w-60">
                    {classroomFullLevel(classroom.data.level, lang)}
                  </span>
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate text-sm font-semibold">
                      {classroom.data.title}
                    </span>
                    {classroom.data.description && (
                      <span className="truncate text-xs text-icon-color/60">
                        {classroom.data.description}
                      </span>
                    )}
                  </span>
                </Link>
              ) : (
                subject.data?.classId &&
                classroom.isLoading && (
                  <span
                    aria-hidden
                    className="mb-1 h-10 w-48 animate-pulse rounded-2xl bg-white/60"
                  />
                )
              )}
              <div className="flex flex-wrap gap-2">
                <div className="w-max rounded-2xl bg-red-600 px-2 py-1">
                  <h2 className="text-xs text-white">
                    {subjectDataLanguage.educationYear(language.data ?? "en")}:{" "}
                    {subject.data ? subject.data?.educationYear : "Loading..."}
                  </h2>
                </div>
                <div className="w-max rounded-2xl bg-orange-400 px-2 py-1">
                  <h2 className="text-xs text-white">
                    {subjectDataLanguage.code(language.data ?? "en")}:{" "}
                    {subject.data ? subject.data?.code : "Loading..."}
                  </h2>
                </div>
              </div>
            </div>
            <div
              className="mt-4 flex flex-col items-end justify-between lg:mt-0"
              onMouseOut={() => setIsMenuVisible(false)}
            >
              <button
                onClick={() => setIsMenuVisible((prev) => !prev)}
                className="flex w-max items-center justify-center gap-1 rounded-2xl bg-white px-2 py-1 text-primary-color hover:bg-primary-color hover:text-white active:scale-110 md:hidden"
              >
                <MdMenu />
              </button>
              <div
                className={`h-full flex-col items-end justify-between ${
                  isMenuVisible
                    ? "animate-in fade-in-0 flex flex-col rounded-2xl bg-white/50 p-5"
                    : "hidden"
                } md:flex`}
              >
                <div className="flex gap-2">
                  {subject.data?.isLocked === true && (
                    <div
                      title="This Subject is being locked"
                      className="flex w-max items-center justify-center rounded-2xl px-2 py-1 text-white hover:bg-gray-300/50"
                    >
                      <span className="text-sm">Subject is locked</span>{" "}
                      <MdLock />
                    </div>
                  )}
                  {archived && (
                    <span className="flex w-max items-center justify-center rounded-full bg-white/80 px-2 py-0.5 text-xs font-medium text-icon-color/70">
                      {subjectUiLanguage.archived(lang)}
                    </span>
                  )}
                  <button
                    onClick={() => {
                      router.replace({
                        query: { ...router.query, menu: "SettingSubject" },
                      });
                    }}
                    className="flex w-max items-center justify-center gap-1 rounded-2xl bg-white px-2 py-1 text-primary-color hover:bg-primary-color hover:text-white active:scale-110"
                  >
                    <CiCircleInfo />
                    {subjectDataLanguage.moreInfo(language.data ?? "en")}
                  </button>
                  {!archived && (
                    <label
                      title="Change Background Image (Recommended size 1600x500 - Ratio 16:5)"
                      className="flex w-max cursor-pointer items-center justify-center gap-1 rounded-2xl bg-white px-2 py-1 text-primary-color hover:bg-primary-color hover:text-white active:scale-110"
                    >
                      <SlPicture />
                      <input
                        disabled={loading}
                        accept="image/*"
                        id="dropzone-file"
                        onChange={handleUploadImage}
                        type="file"
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap justify-end gap-3">
                  {teacherOnSubjects.data ? (
                    <ListMemberCircle
                      setTrigger={setTriggerInviteTeacher}
                      members={teacherOnSubjects.data}
                    />
                  ) : (
                    // Keep this fallback inside an element: browser translation
                    // (Chrome/Google Translate) re-parents bare text nodes into
                    // <font> tags, and React then throws NotFoundError when it
                    // removes the text node to mount ListMemberCircle.
                    <span>Loading...</span>
                  )}
                  <button
                    onClick={() => setTriggerQRCode((prev) => !prev)}
                    aria-label="QR Code Subject"
                    className="flex w-full max-w-40 items-center justify-center gap-1 rounded-2xl bg-white px-2 py-1 text-xs text-primary-color hover:bg-primary-color hover:text-white active:scale-110 sm:w-40"
                  >
                    {subjectDataLanguage.qrCode(language.data ?? "en")}
                    <IoQrCode />
                  </button>
                  <button
                    onClick={() => {
                      setTriggerLineConnect((prev) =>
                        toggleLineConnect(prev, archived),
                      );
                    }}
                    disabled={archived}
                    aria-label="QR Code Subject"
                    className="flex w-full max-w-32 items-center justify-center gap-1 rounded-2xl bg-[#00B900] px-2 py-1 text-xs text-white active:scale-110 disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100 sm:w-32"
                  >
                    {verifiedLineGroups(lineGroups.data).length > 0 ? (
                      <>
                        CONNECTED <FaCheck />
                      </>
                    ) : (
                      subjectDataLanguage.line(language.data ?? "en")
                    )}
                    <FaLine />
                  </button>
                </div>
              </div>
            </div>
          </section>
        </header>
        <main>
          {selectMenu === "Subject" && (
            <Subject
              toast={toast}
              setSelectStudent={setSelectStudent}
              subjectId={subjectId}
            />
          )}{" "}
          {selectMenu === "Classwork" && subject.data && (
            <Classwork
              schoolId={subject.data?.schoolId}
              subjectId={subjectId}
              toast={toast}
            />
          )}
          {selectMenu === "Grade" && (
            <Grade toast={toast} subjectId={subjectId} />
          )}
          {selectMenu === "Attendance" && (
            <Attendance toast={toast} subjectId={subjectId} />
          )}
          {selectMenu === "SettingSubject" && school.data && (
            <Setting subjectId={subjectId} schoolId={school.data.id} />
          )}
        </main>
        <footer className="h-20"></footer>
      </SubjectLayout>
    </>
  );
}

export default Index;

export const getServerSideProps: GetServerSideProps = async (ctx) => {
  const params = ctx.params;

  if (!params?.subjectId) {
    return {
      notFound: true,
    };
  }

  return {
    props: {
      subjectId: params.subjectId,
    },
  };
};
