import { Link } from "react-router-dom";
import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Boxes, FileStack, MessageSquare, Store, TrendingUp } from "lucide-react";
import { useAuth } from "../features/auth/AuthProvider";
import { useComparisons } from "../lib/dataService";
import { buildComparisonTrend, flattenDocuments, buildVendorInsights, shortDate } from "../lib/utils";
import { StatCard } from "../components/StatCard";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { StatusBadge } from "../components/StatusBadge";

export default function AdminDashboard() {
  const { profile, isDemo } = useAuth();
  const { comparisons } = useComparisons(profile, isDemo);
  const documents = flattenDocuments(comparisons);
  const vendorInsights = buildVendorInsights(comparisons);
  const active = comparisons.filter((item) => ["submitted", "in-review", "active"].includes(item.status)).length;
  const comparisonTrend = useMemo(() => buildComparisonTrend(comparisons), [comparisons]);
  const recentComparisons = useMemo(
    () =>
      [...comparisons]
        .sort((a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime())
        .slice(0, 3),
    [comparisons],
  );

  return (
    <div className="space-y-6 pb-24 md:pb-0">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="min-w-0">
          <p className="text-sm font-medium text-secondary">Admin dashboard</p>
          <h1 className="text-3xl font-bold leading-tight text-on-surface sm:text-4xl">Procurement Review</h1>
          <p className="mt-1 text-sm text-secondary">Monitor comparisons, vendor trends, document uploads, and remarks.</p>
        </div>
        <Button className="w-full sm:w-auto" asChild>
          <Link to="/comparisons">Open comparison queue</Link>
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
        <StatCard label="Total Comparisons" value={comparisons.length} icon={Boxes} to="/comparisons?status=all" />
        <StatCard label="Active Comparisons" value={active} icon={TrendingUp} tone="green" to="/comparisons?status=open" />
        <StatCard label="Total Vendors" value={vendorInsights.length} icon={Store} tone="slate" to="/vendors" />
        <StatCard label="Uploaded Documents" value={documents.length} icon={FileStack} to="/documents" />
        <StatCard label="Recent Activity" value={comparisons.flatMap((item) => item.activity).length} icon={MessageSquare} tone="green" to="/comparisons?status=all" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <CardTitle>Recent Comparisons</CardTitle>
              <p className="mt-1 text-xs text-secondary">Showing latest {Math.min(recentComparisons.length, 3)} of {comparisons.length}</p>
            </div>
            <Button variant="secondary" size="sm" className="w-full sm:w-auto" asChild>
              <Link to="/comparisons">View all</Link>
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="hidden grid-cols-12 gap-3 border-b border-outline-variant bg-surface-container-low px-4 py-3 text-xs font-bold uppercase text-secondary lg:grid">
              <div className="col-span-4">Purchase</div>
              <div className="col-span-2">Department</div>
              <div className="col-span-2">Owner</div>
              <div className="col-span-2">Vendors</div>
              <div className="col-span-2 text-right">Action</div>
            </div>
            <div className="divide-y divide-outline-variant">
              {recentComparisons.length ? recentComparisons.map((comparison) => (
                <div key={comparison.id} className="grid gap-3 p-4 lg:grid-cols-12 lg:items-center">
                  <div className="min-w-0 lg:col-span-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="break-words font-semibold">{comparison.title}</p>
                      <StatusBadge status={comparison.status} />
                    </div>
                    <p className="break-words text-xs text-secondary">{comparison.requestId} - {shortDate(comparison.updatedAt)}</p>
                  </div>
                  <p className="break-words text-sm text-secondary lg:col-span-2">{comparison.department}</p>
                  <p className="break-words text-sm text-secondary lg:col-span-2">{comparison.createdByName}</p>
                  <p className="text-sm font-semibold lg:col-span-2">{comparison.vendors.length} vendors</p>
                  <div className="lg:col-span-2 lg:text-right">
                    <Button variant="secondary" size="sm" className="w-full sm:w-auto" asChild>
                      <Link to={`/comparisons/${comparison.id}`}>Review</Link>
                    </Button>
                  </div>
                </div>
              )) : (
                <div className="p-8 text-center text-sm text-secondary">No comparisons submitted yet.</div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Vendor Insights</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {vendorInsights.length ? vendorInsights.slice(0, 5).map((vendor) => (
              <Link key={vendor.id} to="/vendors" className="block rounded-md border border-outline-variant p-3 hover:bg-surface-bright">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 break-words font-semibold text-on-surface">{vendor.vendorName}</p>
                  <Badge className="shrink-0" variant="green">{vendor.totalQuotes} quotes</Badge>
                </div>
                <p className="mt-1 break-all text-xs text-secondary">{vendor.gstNumber}</p>
              </Link>
            )) : (
              <p className="text-sm text-secondary">No vendor history yet.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Comparison and Upload Volume</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonTrend}>
                <CartesianGrid stroke="#e0e3e5" vertical={false} />
                <XAxis dataKey="month" stroke="#515f74" fontSize={12} />
                <YAxis stroke="#515f74" fontSize={12} />
                <Tooltip />
                <Legend />
                <Bar dataKey="comparisons" fill="#FF6B35" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="documents" fill="#007d55" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
