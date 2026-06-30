import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Boxes, Clock3, FileText, Plus, Store } from "lucide-react";
import { useAuth } from "../features/auth/AuthProvider";
import { useComparisons } from "../lib/dataService";
import { buildComparisonTrend, currency, shortDate, timeAgo } from "../lib/utils";
import { StatCard } from "../components/StatCard";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { StatusBadge } from "../components/StatusBadge";

export default function EmployeeDashboard() {
  const { profile, isDemo } = useAuth();
  const { comparisons } = useComparisons(profile, isDemo);
  const trendData = buildComparisonTrend(comparisons);
  const drafts = comparisons.filter((item) => item.status === "draft");
  const recent = comparisons.slice(0, 3);
  const totalVendors = comparisons.reduce((sum, item) => sum + item.vendors.length, 0);
  const totalValue = comparisons.reduce((sum, item) => sum + item.vendors.reduce((subtotal, vendor) => subtotal + vendor.finalAmount, 0), 0);

  return (
    <div className="space-y-6 pb-24 md:pb-0">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div className="min-w-0">
          <p className="text-sm font-medium text-secondary">Employee workspace</p>
          <h1 className="text-3xl font-bold leading-tight text-on-surface sm:text-4xl">Overview</h1>
          <p className="mt-1 text-sm text-secondary">Your daily procurement activity snapshot.</p>
        </div>
        <div className="flex gap-2 sm:self-start md:self-auto">
          <Button className="w-full sm:w-auto" asChild>
            <Link to="/comparisons/new">
              <Plus className="size-4" />
              New Comparison
            </Link>
          </Button>
        </div>
      </div>

      <motion.div
        className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <StatCard label="Total Comparisons" value={comparisons.length} icon={Boxes} detail="Across your departments" to="/comparisons?status=all" />
        <StatCard label="Draft Comparisons" value={drafts.length} icon={Clock3} tone="slate" detail="Autosaved and editable" to="/comparisons?status=draft" />
        <StatCard label="Vendor Quotations" value={totalVendors} icon={Store} tone="green" detail="Compared side by side" to="/vendors" />
        <StatCard label="Document Value" value={currency(totalValue)} icon={FileText} tone="blue" detail="Gross quoted total" />
      </motion.div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
            <CardTitle>Recent Comparisons</CardTitle>
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
              <Button variant="secondary" size="sm" className="w-full sm:w-auto" asChild>
                <Link to="/comparisons?status=draft">View drafts</Link>
              </Button>
              <Button variant="secondary" size="sm" className="w-full sm:w-auto" asChild>
                <Link to="/comparisons?status=all">View all</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-outline-variant">
              {recent.map((comparison) => (
                <Link
                  key={comparison.id}
                  to={`/comparisons/${comparison.id}`}
                  className="grid gap-3 px-4 py-4 transition-colors hover:bg-surface-bright md:grid-cols-[1fr_auto]"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="break-words font-semibold text-on-surface">{comparison.title}</p>
                      <StatusBadge status={comparison.status} />
                    </div>
                    <p className="mt-1 break-words text-sm text-secondary">
                      {comparison.requestId} - {comparison.department} - Required {shortDate(comparison.requiredDate)}
                    </p>
                  </div>
                  <div className="shrink-0 text-left md:text-right">
                    <p className="text-sm font-semibold">{comparison.vendors.length} vendors</p>
                    <p className="text-xs text-secondary">{timeAgo(comparison.updatedAt)}</p>
                  </div>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Activity Timeline</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {comparisons.flatMap((item) => item.activity).slice(0, 5).map((activity) => (
              <div key={activity.id} className="flex gap-3">
                <div className="mt-1 size-2 rounded-full bg-primary-container" />
                <div>
                  <p className="text-sm font-semibold text-on-surface">{activity.action}</p>
                  <p className="text-xs text-secondary">{activity.actorName} - {timeAgo(activity.timestamp)}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Submission Trend</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData}>
                <defs>
                  <linearGradient id="comparisonFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FF6B35" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#FF6B35" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#e0e3e5" vertical={false} />
                <XAxis dataKey="month" stroke="#515f74" fontSize={12} />
                <YAxis stroke="#515f74" fontSize={12} />
                <Tooltip />
                <Area type="monotone" dataKey="comparisons" stroke="#FF6B35" fill="url(#comparisonFill)" strokeWidth={2} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
