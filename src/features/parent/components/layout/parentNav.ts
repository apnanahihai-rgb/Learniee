import {
  Award,
  BookOpen,
  Calendar,
  CalendarClock,
  ClipboardList,
  CreditCard,
  FileText,
  FileVideo,
  Gift,
  GraduationCap,
  Heart,
  LayoutDashboard,
  LifeBuoy,
  ListChecks,
  Megaphone,
  MessageCircle,
  Newspaper,
  Search,
  Settings,
  User,
  Users,
  UsersRound,
  Video,
  Wallet,
} from "lucide-react";

import type { RoleNavConfig } from "@/features/shared/components/nav/roleNav";

/**
 * Parent menu. Every tab of a hub page (`?tab=`) is now its own menu item,
 * grouped under a collapsible heading like the Admin sidebar. Tab keys are
 * unchanged, so old links and notification deep links still work.
 */
export const PARENT_NAV_CONFIG: RoleNavConfig = {
  items: {
    home: { id: "home", label: "Home", href: "/parent", exact: true, icon: LayoutDashboard },

    courses: { id: "courses", label: "Find a course", short: "Courses", href: "/parent/courses", icon: Search },
    teachers: {
      id: "teachers",
      label: "Teachers",
      href: "/parent/courses?tab=teachers",
      matches: ["/parent/teachers"],
      icon: GraduationCap,
    },
    favourites: {
      id: "favourites",
      label: "Favourites",
      href: "/parent/courses?tab=favourites",
      icon: Heart,
    },
    requestClass: {
      id: "requestClass",
      label: "Request a class",
      href: "/parent/courses?tab=request",
      matches: ["/parent/request-class"],
      icon: ClipboardList,
    },
    groups: { id: "groups", label: "Group classes", href: "/parent/group-classes", icon: UsersRound },

    classes: {
      id: "classes",
      label: "My classes",
      short: "Classes",
      href: "/parent/my-classes",
      matches: ["/parent/enrollments"],
      icon: ListChecks,
    },
    homework: {
      id: "homework",
      label: "Homework",
      href: "/parent/my-classes?tab=homework",
      matches: ["/parent/homework-tests"],
      icon: BookOpen,
    },
    recordings: {
      id: "recordings",
      label: "Recordings",
      href: "/parent/my-classes?tab=recordings",
      icon: FileVideo,
    },
    messages: {
      id: "messages",
      label: "Messages",
      href: "/parent/my-classes?tab=chat",
      matches: ["/parent/chat"],
      icon: MessageCircle,
    },
    demos: {
      id: "demos",
      label: "Demos",
      href: "/parent/my-classes?tab=demos",
      matches: ["/parent/demo-feedback", "/parent/free-demo"],
      icon: Video,
    },
    library: {
      id: "library",
      label: "Library",
      href: "/parent/my-classes?tab=resources",
      matches: ["/parent/resources", "/parent/certificates"],
      icon: Award,
    },

    calendar: {
      id: "calendar",
      label: "Calendar",
      href: "/parent/calendar",
      matches: ["/parent/classes"],
      icon: Calendar,
    },
    leaveReschedule: {
      id: "leaveReschedule",
      label: "Leave and Reschedule",
      href: "/parent/reschedule",
      icon: CalendarClock,
    },

    payments: { id: "payments", label: "Payments", href: "/parent/payments", icon: CreditCard },
    wallet: {
      id: "wallet",
      label: "Wallet",
      href: "/parent/payments?tab=wallet",
      matches: ["/parent/wallet"],
      icon: Wallet,
    },
    referral: {
      id: "referral",
      label: "Referral",
      href: "/parent/payments?tab=referral",
      matches: ["/parent/referral"],
      icon: Gift,
    },

    profile: {
      id: "profile",
      label: "Profile",
      href: "/parent/account",
      matches: ["/parent/profile"],
      icon: User,
    },
    students: {
      id: "students",
      label: "Students",
      href: "/parent/account?tab=students",
      matches: ["/parent/students"],
      icon: Users,
    },
    settings: {
      id: "settings",
      label: "Settings",
      href: "/parent/account?tab=settings",
      matches: ["/parent/settings"],
      icon: Settings,
    },

    community: { id: "community", label: "Community", href: "/parent/community", icon: Megaphone },
    blogs: { id: "blogs", label: "Blogs", href: "/parent/blogs", icon: Newspaper },
    companyPapers: { id: "companyPapers", label: "Company papers", href: "/parent/company-documents", icon: FileText },
    help: { id: "help", label: "Help", href: "/parent/complain", icon: LifeBuoy },
  },
  groups: [
    { ids: ["home"] },
    { label: "Find a course", ids: ["courses", "teachers", "favourites", "requestClass"] },
    { label: "My classes", ids: ["classes", "groups", "homework", "recordings", "messages", "demos", "library"] },
    { label: "Schedule", ids: ["calendar", "leaveReschedule"] },
    { label: "Payments", ids: ["payments", "wallet"] },
    { label: "Account", ids: ["profile", "students", "settings"] },
    { ids: ["community", "blogs", "referral", "companyPapers", "help"] },
  ],
  bottomIds: ["home", "courses", "classes", "calendar"],
};
