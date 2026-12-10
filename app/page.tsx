import { Suspense } from 'react';
import { getCurrentUser } from '@/lib/auth';
import { loadDashboard } from '@/lib/dashboard';
import { Header } from './_components/header';
import { Kpis } from './_components/kpis';
import { Intake } from './_components/intake';
import { TopProblems } from './_components/top-problems';
import { Trends } from './_components/trends';
import { Cases } from './_components/cases';
import { Recent } from './_components/recent';

export default function Home() {
  return (
    <Suspense fallback={<p className="p-6 text-muted-foreground">Memuat dasbor…</p>}>
      <Dashboard />
    </Suspense>
  );
}

// Reads the login cookie, so it renders per request inside the Suspense boundary.
async function Dashboard() {
  const user = await getCurrentUser();
  const d = await loadDashboard();
  const approver = user.role === 'approver';

  return (
    <>
      <Header user={user} />
      <main className="mx-auto w-full max-w-6xl space-y-6 p-6">
        <Kpis kpi={d.kpi} week={d.latest} />
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-2"><Intake approver={approver} /></div>
          <div className="lg:col-span-3"><TopProblems top={d.top} /></div>
        </div>
        <Recent rows={d.recentComplaints} />
        <Cases cases={d.cases} approver={approver} />
        <Trends weeks={d.weeks} trend={d.trend} spikes={d.spikes} />
      </main>
    </>
  );
}
