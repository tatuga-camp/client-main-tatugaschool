import React, { memo, useState } from "react";
import { BsQrCode } from "react-icons/bs";
import { FaRandom, FaStopwatch20, FaWpforms } from "react-icons/fa";
import { TbArrowsRandom } from "react-icons/tb";
import { GiCardPick, GiOpenTreasureChest } from "react-icons/gi";
import { LuScanFace } from "react-icons/lu";
import { MdGridOn, MdHeadphones, MdQrCode2 } from "react-icons/md";
import { PiCloudFog } from "react-icons/pi";
import {
  footerGroupLanguage,
  footerOnSubjectDataLangugae,
} from "../../data/languages";
import { useGetLanguage } from "../../react-query";

type MenuItem = {
  title:
    | "StopWatch"
    | "Attendance"
    | "AttendanceQRCode"
    | "WheelOfName"
    | "SlidePicker"
    | "CardPicker"
    | "TreasurePicker"
    | "FacePicker"
    | "NoisyDetector"
    | "QRCodeGenerator"
    | "Bingo"
    | "WordCloud";
  icon: React.ReactNode;
  inactiveClasses: string;
  activeClasses: string;
};

type MenuGroup = {
  group: keyof typeof footerGroupLanguage;
  icon: React.ReactNode;
  items: MenuItem[];
};

const menuGroups: MenuGroup[] = [
  {
    group: "Attendance",
    icon: <FaWpforms />,
    items: [
      {
        title: "Attendance",
        icon: <FaWpforms />,
        inactiveClasses:
          "bg-red-100 text-red-700 hover:bg-red-200 active:bg-red-500 active:text-white",
        activeClasses: "bg-red-500 text-white",
      },
      {
        title: "AttendanceQRCode",
        icon: <BsQrCode />,
        inactiveClasses:
          "bg-orange-100 text-orange-700 hover:bg-orange-200 active:bg-orange-500 active:text-white",
        activeClasses: "bg-orange-500 text-white",
      },
    ],
  },
  {
    group: "Pickers",
    icon: <TbArrowsRandom />,
    items: [
      {
        title: "WheelOfName",
        icon: <TbArrowsRandom />,
        inactiveClasses:
          "bg-yellow-100 text-yellow-800 hover:bg-yellow-200 active:bg-yellow-500 active:text-yellow-900",
        activeClasses: "bg-yellow-500 text-yellow-900",
      },
      {
        title: "SlidePicker",
        icon: <FaRandom />,
        inactiveClasses:
          "bg-indigo-100 text-indigo-700 hover:bg-indigo-200 active:bg-indigo-500 active:text-white",
        activeClasses: "bg-indigo-500 text-white",
      },
      {
        title: "CardPicker",
        icon: <GiCardPick />,
        inactiveClasses:
          "bg-red-100 text-red-700 hover:bg-red-200 active:bg-red-500 active:text-white",
        activeClasses: "bg-red-500 text-white",
      },
      {
        title: "TreasurePicker",
        icon: <GiOpenTreasureChest />,
        inactiveClasses:
          "bg-amber-100 text-amber-800 hover:bg-amber-200 active:bg-amber-500 active:text-amber-950",
        activeClasses: "bg-amber-500 text-amber-950",
      },
      {
        title: "FacePicker",
        icon: <LuScanFace />,
        inactiveClasses:
          "bg-teal-100 text-teal-700 hover:bg-teal-200 active:bg-teal-500 active:text-white",
        activeClasses: "bg-teal-500 text-white",
      },
    ],
  },
  {
    group: "Tools",
    icon: <FaStopwatch20 />,
    items: [
      {
        title: "StopWatch",
        icon: <FaStopwatch20 />,
        inactiveClasses:
          "bg-blue-100 text-blue-700 hover:bg-blue-200 active:bg-blue-500 active:text-white",
        activeClasses: "bg-blue-500 text-white",
      },
      {
        title: "NoisyDetector",
        icon: <MdHeadphones />,
        inactiveClasses:
          "bg-blue-100 text-blue-700 hover:bg-blue-200 active:bg-blue-500 active:text-white",
        activeClasses: "bg-blue-500 text-white",
      },
      {
        title: "QRCodeGenerator",
        icon: <MdQrCode2 />,
        inactiveClasses:
          "bg-blue-100 text-blue-700 hover:bg-blue-200 active:bg-blue-500 active:text-white",
        activeClasses: "bg-blue-500 text-white",
      },
      {
        title: "Bingo",
        icon: <MdGridOn />,
        inactiveClasses:
          "bg-blue-100 text-blue-700 hover:bg-blue-200 active:bg-blue-500 active:text-white",
        activeClasses: "bg-blue-500 text-white",
      },
    ],
  },
  {
    group: "Activities",
    icon: <PiCloudFog />,
    items: [
      {
        title: "WordCloud",
        icon: <PiCloudFog />,
        inactiveClasses:
          "bg-purple-100 text-purple-700 hover:bg-purple-200 active:bg-purple-500 active:text-white",
        activeClasses: "bg-purple-500 text-white",
      },
    ],
  },
];

export type ListMenuFooter = MenuItem["title"] | "EMTY";

type Props = {
  setSelectFooter: React.Dispatch<React.SetStateAction<ListMenuFooter>>;
  selectFooter: ListMenuFooter;
  archived?: boolean;
  /** The timer is not a popup like the rest: it has its own open state. */
  stopwatchOpen: boolean;
  onToggleStopwatch: () => void;
};

const WRITE_TOOLS: MenuItem["title"][] = ["Attendance", "AttendanceQRCode"];

// data-guide names for the demo guide: "footer-group-tools",
// "footer-wheel-of-name", "footer-attendance-qr-code", ...
const toGuideName = (name: string) =>
  name
    .replace(/([a-z])([A-Z])/g, "$1-$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1-$2")
    .toLowerCase();

function FooterSubject({
  setSelectFooter,
  selectFooter,
  archived,
  stopwatchOpen,
  onToggleStopwatch,
}: Props) {
  const language = useGetLanguage();
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const isActive = (title: MenuItem["title"]) =>
    title === "StopWatch" ? stopwatchOpen : selectFooter === title;

  return (
    <div className="relative w-full max-w-full border-t-2 border-black">
      <div
        className={`grid h-14 w-full ${archived ? "grid-cols-3" : "grid-cols-4"} bg-white md:flex md:flex-nowrap md:items-center md:justify-center md:gap-3 md:px-3`}
      >
        {menuGroups
          .map((group) => ({
            ...group,
            items: archived
              ? group.items.filter((i) => !WRITE_TOOLS.includes(i.title))
              : group.items,
          }))
          .filter((group) => group.items.length > 0)
          .map((group, idx) => {
            const isOpen = openGroup === group.group;
            const groupActive = group.items.some((i) => isActive(i.title));
            return (
              <div key={group.group} className="relative flex w-full md:w-auto">
                <button
                  data-guide={`footer-group-${toGuideName(group.group)}`}
                  onClick={() =>
                    setOpenGroup((prev) =>
                      prev === group.group ? null : group.group,
                    )
                  }
                  className={`flex h-full w-full flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-semibold transition-colors duration-200 md:h-auto md:w-auto md:flex-row md:gap-1 md:rounded-2xl md:px-4 md:py-2 md:text-xs ${
                    groupActive || isOpen
                      ? "bg-primary-color text-white"
                      : "bg-background-color text-icon-color hover:bg-gray-200"
                  }`}
                >
                  <span className="text-lg md:text-xs">{group.icon}</span>
                  <span className="max-w-full truncate">
                    {footerGroupLanguage[group.group](language.data ?? "en")}
                  </span>
                  <span className="hidden text-[10px] opacity-60 md:inline">
                    ▾
                  </span>
                </button>

                {isOpen && (
                  <div
                    className={`absolute bottom-full z-50 mb-2 flex w-max max-w-[calc(100vw-1rem)] flex-col gap-2 rounded-2xl border border-gray-200 bg-white p-2 shadow-xl ${
                      idx < 2 ? "left-0" : "right-0"
                    } md:left-1/2 md:right-auto md:max-w-none md:-translate-x-1/2`}
                  >
                    {group.items.map((menu) => (
                      <button
                        key={menu.title}
                        data-guide={`footer-${toGuideName(menu.title)}`}
                        onClick={() => {
                          if (menu.title === "StopWatch") {
                            onToggleStopwatch();
                          } else {
                            setSelectFooter(() =>
                              selectFooter === menu.title ? "EMTY" : menu.title,
                            );
                          }
                          setOpenGroup(null);
                        }}
                        className={`flex items-center justify-start gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold transition-colors duration-200 ${
                          isActive(menu.title)
                            ? menu.activeClasses
                            : menu.inactiveClasses
                        }`}
                      >
                        {menu.icon}
                        {footerOnSubjectDataLangugae[
                          menu.title as keyof typeof footerOnSubjectDataLangugae
                        ](language.data ?? "en")}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
      </div>

      {openGroup && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setOpenGroup(null)}
        />
      )}
    </div>
  );
}

export default memo(FooterSubject);
