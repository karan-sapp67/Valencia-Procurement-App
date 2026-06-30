export const comparisonTrend = [
  { month: "Jan", comparisons: 12, documents: 45 },
  { month: "Feb", comparisons: 18, documents: 52 },
  { month: "Mar", comparisons: 15, documents: 48 },
  { month: "Apr", comparisons: 25, documents: 70 },
  { month: "May", comparisons: 32, documents: 85 },
  { month: "Jun", comparisons: 28, documents: 78 },
];

export const recentActivity = [
  {
    id: "act-1",
    action: "Comparison submitted",
    actorName: "Neha Iyer",
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
    detail: "3 vendor quotations included.",
  },
  {
    id: "act-2",
    action: "Draft saved",
    actorName: "Arjun Singh",
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    detail: "Updated base prices for Vendor 1.",
  },
];
