import { useMemo } from "react";
import { Link } from "react-router-dom";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Bell, BellRing, CheckCheck, CheckCircle2, Inbox, XCircle } from "lucide-react";
import type { PurchaseComparison, UserProfile } from "../types";
import { cn, timeAgo } from "../lib/utils";
import { useAppStore } from "../store/appStore";
import { Button } from "./ui/button";

type NotificationItem = {
  id: string;
  title: string;
  body: string;
  meta: string;
  href: string;
  timestamp: string;
  kind: "admin-new" | "employee-approved" | "employee-denied";
};

function submittedAt(comparison: PurchaseComparison) {
  return comparison.activity.find((activity) => activity.action === "Comparison submitted")?.timestamp ?? comparison.createdAt;
}

function buildNotifications(comparisons: PurchaseComparison[], profile: UserProfile): NotificationItem[] {
  const items = comparisons.flatMap((comparison): NotificationItem[] => {
    if (profile.role === "admin") {
      if (!["submitted", "in-review", "active"].includes(comparison.status)) return [];
      const timestamp = submittedAt(comparison);
      return [
        {
          id: `${profile.uid}:admin:new-comparison:${comparison.id}:${timestamp}`,
          title: "New Comparison Received",
          body: `${comparison.requestId} - ${comparison.title}`,
          meta: `${comparison.createdByName} - ${timeAgo(timestamp)}`,
          href: `/comparisons/${comparison.id}`,
          timestamp,
          kind: "admin-new",
        },
      ];
    }

    if (!["accepted", "denied"].includes(comparison.status)) return [];
    const timestamp = comparison.decisionAt ?? comparison.updatedAt;
    const selectedVendor = comparison.vendors.find((vendor) => vendor.id === comparison.selectedVendorId);
    const approved = comparison.status === "accepted";
    return [
      {
        id: `${profile.uid}:employee:decision:${comparison.id}:${comparison.status}:${timestamp}`,
        title: approved ? "Comparison Approved" : "Comparison Denied",
        body: `${comparison.requestId} - ${comparison.title}${approved && selectedVendor ? ` - ${selectedVendor.vendorName}` : ""}`,
        meta: `${comparison.decisionByName ?? "Admin"} - ${timeAgo(timestamp)}`,
        href: `/comparisons/${comparison.id}`,
        timestamp,
        kind: approved ? "employee-approved" : "employee-denied",
      },
    ];
  });

  return items
    .filter((item) => Boolean(item.timestamp))
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

function notificationIcon(kind: NotificationItem["kind"]) {
  if (kind === "employee-approved") return CheckCircle2;
  if (kind === "employee-denied") return XCircle;
  return Inbox;
}

function iconTone(kind: NotificationItem["kind"]) {
  if (kind === "employee-approved") return "bg-tertiary-fixed/30 text-tertiary";
  if (kind === "employee-denied") return "bg-error-container text-error";
  return "bg-secondary-container text-primary";
}

export function NotificationCenter({ comparisons, profile }: { comparisons: PurchaseComparison[]; profile: UserProfile }) {
  const readNotificationIds = useAppStore((state) => state.readNotificationIds);
  const markNotificationsRead = useAppStore((state) => state.markNotificationsRead);
  const markAllNotificationsRead = useAppStore((state) => state.markAllNotificationsRead);

  const notifications = useMemo(() => buildNotifications(comparisons, profile), [comparisons, profile]);
  const visibleNotifications = notifications.slice(0, 12);
  const unreadIds = notifications.filter((item) => !readNotificationIds.includes(item.id)).map((item) => item.id);
  const unreadCount = unreadIds.length;

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button type="button" variant="ghost" size="icon" className="relative shrink-0" aria-label="Open notifications">
          {unreadCount ? <BellRing className="size-5 text-primary" /> : <Bell className="size-5" />}
          {unreadCount ? (
            <span className="absolute right-1.5 top-1 grid min-w-4 place-items-center rounded-full bg-error px-1 text-[10px] font-bold leading-4 text-white">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          ) : null}
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          collisionPadding={8}
          sideOffset={8}
          className="z-50 mr-2 flex max-h-[min(28rem,var(--radix-dropdown-menu-content-available-height))] w-[min(calc(100vw-2rem),24rem)] flex-col overflow-hidden rounded-lg border border-outline-variant bg-white shadow-modal"
        >
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-outline-variant px-4 py-3">
            <div>
              <p className="text-sm font-bold text-on-surface">Notifications</p>
              <p className="text-xs text-secondary">{unreadCount ? `${unreadCount} unread update${unreadCount === 1 ? "" : "s"}` : "All caught up"}</p>
            </div>
            {notifications.length ? (
              <button
                type="button"
                className="focus-ring inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-primary hover:bg-secondary-container/50"
                onClick={() => markAllNotificationsRead(notifications.map((item) => item.id))}
              >
                <CheckCheck className="size-3.5" />
                Mark read
              </button>
            ) : null}
          </div>

          {visibleNotifications.length ? (
            <div className="min-h-0 flex-1 overflow-y-auto py-1">
              {visibleNotifications.map((item) => {
                const unread = !readNotificationIds.includes(item.id);
                const Icon = notificationIcon(item.kind);
                return (
                  <DropdownMenu.Item key={item.id} asChild>
                    <Link
                      to={item.href}
                      className={cn(
                        "flex gap-3 px-4 py-3 outline-none transition-colors hover:bg-surface-bright focus:bg-surface-bright",
                        unread && "bg-secondary-container/25",
                      )}
                      onClick={() => markNotificationsRead([item.id])}
                    >
                      <span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-full", iconTone(item.kind))}>
                        <Icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-on-surface">{item.title}</span>
                          {unread ? <span className="size-2 shrink-0 rounded-full bg-primary-container" /> : null}
                        </span>
                        <span className="mt-0.5 line-clamp-2 text-xs leading-5 text-secondary">{item.body}</span>
                        <span className="mt-1 block text-[11px] font-medium text-secondary">{item.meta}</span>
                      </span>
                    </Link>
                  </DropdownMenu.Item>
                );
              })}
            </div>
          ) : (
            <div className="px-4 py-8 text-center text-sm text-secondary">
              {profile.role === "admin" ? "No new comparison notifications yet." : "No approval notifications yet."}
            </div>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
