import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useParams } from "react-router-dom";
import { BASE } from "./lib/api";
import { useAuth } from "./context/AuthContext";
import { ClientFrame } from "./components/ClientFrame";
import { ClientScopeProvider, useClientScope } from "./context/ClientScope";
import { CardSkeleton } from "./components/ui";
import { homePathFor } from "../shared/permissions";
import { userCan } from "./lib/can";
import { CrmFrame, Needs, ProtectedLayout } from "./components/frames";

// Pages
const Projects = lazy(() => import("./pages/projects/Projects").then((m) => ({ default: m.Projects })));
const ProjectDetail = lazy(() => import("./pages/projects/ProjectDetail").then((m) => ({ default: m.ProjectDetail })));
const CardPage = lazy(() => import("./pages/planning/CardPage").then((m) => ({ default: m.CardPage })));
const Today = lazy(() => import("./pages/projects/Today").then((m) => ({ default: m.Today })));
const AdminHome = lazy(() => import("./pages/AdminHome").then((m) => ({ default: m.AdminHome })));
const ClientDashboard = lazy(() => import("./pages/ClientDashboard").then((m) => ({ default: m.ClientDashboard })));
const CreativeView = lazy(() => import("./pages/CreativeView").then((m) => ({ default: m.CreativeView })));
const Reset = lazy(() => import("./pages/Reset").then((m) => ({ default: m.Reset })));
const Invite = lazy(() => import("./pages/Invite").then((m) => ({ default: m.Invite })));
import { Login } from "./pages/Login";
const ShareView = lazy(() => import("./pages/ShareView").then((m) => ({ default: m.ShareView })));
const AdminSettings = lazy(() => import("./pages/AdminSettings").then((m) => ({ default: m.AdminSettings })));
const Brand = lazy(() => import("./pages/Brand").then((m) => ({ default: m.Brand })));
const Setup = lazy(() => import("./pages/Setup").then((m) => ({ default: m.Setup })));
/** The old list of client cards now lives on Home; this address opens the chosen client (or Home when there is none). */
function ClientsRedirect() {
  const { singleId } = useClientScope();
  // the client list loads just after the first render: give it a moment before settling for Home
  const [waited, setWaited] = useState(false);
  useEffect(() => { const id = window.setTimeout(() => setWaited(true), 1500); return () => window.clearTimeout(id); }, []);
  if (!singleId && !waited) return null;
  return <Navigate to={singleId ? `/c/${singleId}` : "/"} replace />;
}
const Input = lazy(() => import("./pages/Input").then((m) => ({ default: m.Input })));
const Board = lazy(() => import("./pages/Board").then((m) => ({ default: m.Board })));
const Sales = lazy(() => import("./pages/Sales").then((m) => ({ default: m.Sales })));
const Planning = lazy(() => import("./pages/Planning").then((m) => ({ default: m.Planning })));
const Styleguide = lazy(() => import("./pages/Styleguide").then((m) => ({ default: m.Styleguide })));
const Profile = lazy(() => import("./pages/Profile").then((m) => ({ default: m.Profile })));
const Automations = lazy(() => import("./pages/automations/Automations").then((m) => ({ default: m.Automations })));
const Organic = lazy(() => import("./pages/Organic").then((m) => ({ default: m.Organic })));
const ClientReport = lazy(() => import("./pages/ClientReport").then((m) => ({ default: m.ClientReport })));
const ShareReport = lazy(() => import("./pages/ClientReport").then((m) => ({ default: m.ShareReport })));
const Approvals = lazy(() => import("./pages/Approvals").then((m) => ({ default: m.Approvals })));
const TeamApprovals = lazy(() => import("./pages/Approvals").then((m) => ({ default: m.TeamApprovals })));
const CrmInbox = lazy(() => import("./pages/crm/CrmInbox").then((m) => ({ default: m.CrmInbox })));
const CrmPipeline = lazy(() => import("./pages/crm/pipeline/CrmPipeline").then((m) => ({ default: m.CrmPipeline })));
const CrmTasks = lazy(() => import("./pages/crm/CrmTasks").then((m) => ({ default: m.CrmTasks })));
const CrmContacts = lazy(() => import("./pages/crm/CrmContacts").then((m) => ({ default: m.CrmContacts })));
const CrmTemplates = lazy(() => import("./pages/crm/CrmTemplates").then((m) => ({ default: m.CrmTemplates })));
const CrmCampaigns = lazy(() => import("./pages/crm/CrmCampaigns").then((m) => ({ default: m.CrmCampaigns })));
const CrmConnection = lazy(() => import("./pages/crm/CrmConnection").then((m) => ({ default: m.CrmConnection })));
const AiInbox = lazy(() => import("./pages/crm/ai/AiInbox").then((m) => ({ default: m.AiInbox })));
const AgentPage = lazy(() => import("./pages/crm/ai/CrmAi").then((m) => ({ default: m.AgentPage })));
const AiAgents = lazy(() => import("./pages/crm/ai/AiAgents").then((m) => ({ default: m.AiAgents })));
const AiKnowledge = lazy(() => import("./pages/crm/ai/AiKnowledge").then((m) => ({ default: m.AiKnowledge })));
const AiAssistant = lazy(() => import("./pages/crm/ai/AiAssistant").then((m) => ({ default: m.AiAssistant })));
const AiSettings = lazy(() => import("./pages/crm/ai/AiSettings").then((m) => ({ default: m.AiSettings })));
const AiReport = lazy(() => import("./pages/crm/ai/AiReport").then((m) => ({ default: m.AiReport })));

/** Any team member with a role (Clients list, scoped to their clients). */
function StaffOnly() {
  const { user } = useAuth();
  return user?.role === "admin" && user.staff_role ? <Outlet /> : <Navigate to={user?.role === "admin" ? "/profile" : "/"} replace />;
}

/** Old address of a page that now lives under a client (/shopee, /organic ...): go to the chosen client's page, or pick a client. */
function ScopedRedirect({ to, source, tab }: { to: string; source?: string; tab?: string }) {
  const { loading, singleId, clientId } = useClientScope();
  const { search } = useLocation();
  if (loading && clientId === null) return <CardSkeleton lines={3} />;
  const id = clientId ?? singleId;
  return <Navigate to={id ? `/c/${id}/${to}${withSource(search, source, tab)}` : "/clients"} replace />;
}

/** The query string with `source` / `tab` set (old Orders and Shopee addresses open that view of Sales, old Assets the Files tab of Brand). */
function withSource(search: string, source?: string, tab?: string) {
  if (!source && !tab) return search;
  const q = new URLSearchParams(search);
  if (source) q.set("source", source);
  if (tab) q.set("tab", tab);
  return `?${q}`;
}

/** An old address under one client that now lives elsewhere under the same client (Assets → Brand › Files, Onboarding → Setup). */
function ClientMoved({ to, tab }: { to: string; tab?: string }) {
  const { search } = useLocation();
  return <Navigate to={`/c/${Number(useParams().id)}/${to}${withSource(search, undefined, tab)}`} replace />;
}

/** Old Orders and Shopee tabs: now views of the client's Sales tab. Keeps the query (Shopee's connect result). */
function SalesMoved({ source }: { source: string }) {
  const { search } = useLocation();
  return <Navigate to={`/c/${Number(useParams().id)}/sales${withSource(search, source)}`} replace />;
}

/** Reads :id from the path so each client page receives a numeric clientId. */
function ClientRoute({ page: Page }: { page: React.ComponentType<{ clientId: number }> }) {
  const clientId = Number(useParams().id);
  if (!Number.isInteger(clientId)) return <Navigate to="/" replace />;
  return <Page clientId={clientId} />;
}

/** Old address of the Alerts tab: alerts now sit in "Needs action" on the client Overview. */
function AlertsMoved() {
  return <Navigate to={`/c/${Number(useParams().id)}`} replace />;
}

/** A client's front page: the dashboard for logins and roles with ads data; other team roles land on the first tab they have. */
function ClientHome() {
  const { user } = useAuth();
  const id = Number(useParams().id);
  if (user?.role === "client" || userCan(user, "ads")) return <ClientRoute page={ClientDashboard} />;
  const tab = userCan(user, "approvals") ? "approvals" : userCan(user, "sales") ? "sales" : "brand";
  return <Navigate to={`/c/${id}/${tab}`} replace />;
}

function RootRedirect() {
  const { user } = useAuth();
  if (user?.role === "admin") {
    const home = homePathFor(user.staff_role);
    return home === "/" ? <AdminHome /> : <Navigate to={home} replace />;
  }
  return <Navigate to={`/c/${user?.client_id}`} replace />;
}

/** Fetch every page's code once the app is idle, so moving between menus never waits on a download. */
const PAGES = [
  () => import("./pages/AdminHome"), () => import("./pages/ClientDashboard"), () => import("./pages/CreativeView"),
  () => import("./pages/Approvals"), () => import("./pages/Brand"), () => import("./pages/ClientReport"),
  () => import("./pages/Setup"), () => import("./pages/Input"), () => import("./pages/SalesGrid"), () => import("./pages/Sales"),
  () => import("./pages/Planning"), () => import("./pages/Board"), () => import("./pages/Organic"),
  () => import("./pages/AdminSettings"), () => import("./pages/Profile"), () => import("./pages/crm/CrmInbox"), () => import("./pages/crm/CrmContacts"),
];

export function App() {
  return (
    // startTransition: while a page's code or data is loading, the page you are on stays up instead of flashing a skeleton
    <BrowserRouter basename={BASE}>
      <ClientScopeProvider>
        <Suspense fallback={null}>
          <Routes>
            {/* Public */}
            <Route path="/login" element={<Login />} />
            <Route path="/invite/:token" element={<Invite />} />
            <Route path="/reset/:token" element={<Reset />} />
            <Route path="/share/:token" element={<ShareView />} />
            <Route path="/share/:token/report" element={<ShareReport />} />

            {/* Signed in: one persistent frame */}
            <Route element={<ProtectedLayout pages={PAGES} />}>
              <Route path="/" element={<RootRedirect />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/c/:id" element={<ClientFrame />}>
                <Route index element={<ClientHome />} />
                <Route element={<Needs feature="ads" clients />}>
                  <Route path="creatives" element={<ClientRoute page={CreativeView} />} />
                  {/* the Alerts tab became "Needs action" at the top of Ads */}
                  <Route path="alerts" element={<AlertsMoved />} />
                  <Route path="report" element={<ClientRoute page={ClientReport} />} />
                  <Route path="automations" element={<ClientRoute page={Automations} />} />
                </Route>
                <Route path="brand" element={<ClientRoute page={Brand} />} />
                {/* Brand files became the Files tab of Brand (audit PR 12) */}
                <Route path="assets" element={<ClientMoved to="brand" tab="files" />} />
                <Route element={<Needs feature="approvals" clients />}>
                  <Route path="approvals" element={<ClientRoute page={Approvals} />} />
                </Route>
                {/* Team only: each page needs its own feature */}
                <Route element={<Needs feature="settings" />}>
                  <Route path="setup" element={<ClientRoute page={Setup} />} />
                  <Route path="onboarding" element={<ClientMoved to="setup" />} />
                </Route>
                <Route element={<Needs feature="content" />}>
                  <Route path="organic" element={<ClientRoute page={Organic} />} />
                </Route>
                <Route element={<Needs feature="sales" />}>
                  <Route path="sales" element={<ClientRoute page={Sales} />} />
                  <Route path="shopee" element={<SalesMoved source="shopee" />} />
                  <Route path="orders" element={<SalesMoved source="jubelio" />} />
                </Route>
              </Route>

              {/* Team only */}
              <Route element={<StaffOnly />}>
                <Route path="/clients" element={<ClientsRedirect />} />
                <Route path="/today" element={<Today />} />
              </Route>
              <Route element={<Needs feature="settings" />}>
                <Route path="/settings" element={<Navigate to="/settings/connections" replace />} />
                <Route path="/settings/:section" element={<AdminSettings />} />
                <Route path="/styleguide" element={<Styleguide />} />
              </Route>
              <Route element={<Needs feature="content" />}>
                <Route path="/assets" element={<ScopedRedirect to="brand" tab="files" />} />
                <Route path="/planning" element={<Planning />} />
                <Route path="/planning/:id" element={<CardPage />} />
                <Route path="/board" element={<Board />} />
                <Route path="/projects" element={<Projects />} />
                <Route path="/projects/:id" element={<ProjectDetail />} />
                <Route path="/organic" element={<ScopedRedirect to="organic" />} />
              </Route>
              <Route element={<Needs feature="sales" />}>
                <Route path="/shopee" element={<ScopedRedirect to="sales" source="shopee" />} />
                <Route path="/conversions" element={<ScopedRedirect to="sales" />} />
              </Route>
              <Route element={<Needs feature="spend" />}>
                <Route path="/input" element={<Input />} />
                <Route path="/spend" element={<Navigate to="/input" replace />} />
              </Route>
              <Route element={<Needs feature="approvals" />}>
                <Route path="/approvals" element={<TeamApprovals />} />
              </Route>
              <Route element={<Needs feature="crm" />}>
                <Route path="/crm" element={<Navigate to="/crm/inbox" replace />} />
                <Route element={<CrmFrame />}>
                  <Route path="/crm/inbox" element={<CrmInbox />} />
                  <Route path="/crm/pipeline" element={<CrmPipeline />} />
                  <Route path="/crm/tasks" element={<CrmTasks />} />
                  <Route path="/crm/contacts" element={<CrmContacts />} />
                  <Route path="/crm/templates" element={<CrmTemplates />} />
                  <Route path="/crm/broadcasts" element={<CrmCampaigns />} />
                  <Route path="/crm/ai" element={<Navigate to="/crm/ai/agents" replace />} />
                  <Route path="/crm/ai/inbox" element={<AiInbox />} />
                  <Route path="/crm/ai/agents" element={<AiAgents />} />
                  <Route path="/crm/ai/agents/default" element={<AgentPage />} />
                  <Route path="/crm/ai/knowledge" element={<AiKnowledge />} />
                  <Route path="/crm/ai/report" element={<AiReport />} />
                  <Route path="/crm/ai/assistant" element={<AiAssistant />} />
                  <Route path="/crm/ai/settings" element={<AiSettings />} />
                  <Route path="/crm/connection" element={<CrmConnection />} />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </ClientScopeProvider>
    </BrowserRouter>
  );
}
