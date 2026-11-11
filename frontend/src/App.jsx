import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import AlertToastStack from "./components/AlertToast";
import Layout from "./components/Layout";
import { Skeleton } from "./components/ui";
import { useAuth } from "./context/AuthContext";
import { homeFor } from "./lib/nav";
import Landing from "./pages/Landing";
import Login from "./pages/Login";

const Dashboard = lazy(() => import("./pages/user/Dashboard"));
const Transfer = lazy(() => import("./pages/user/Transfer"));
const SimulatePurchase = lazy(() => import("./pages/user/SimulatePurchase"));
const Cards = lazy(() => import("./pages/user/Cards"));
const Transactions = lazy(() => import("./pages/user/Transactions"));
const Alerts = lazy(() => import("./pages/user/Alerts"));
const Security = lazy(() => import("./pages/user/Security"));

const Overview = lazy(() => import("./pages/admin/Overview"));
const FraudMap = lazy(() => import("./pages/admin/FraudMap"));
const CaseQueue = lazy(() => import("./pages/admin/CaseQueue"));
const RuleBuilder = lazy(() => import("./pages/admin/RuleBuilder"));
const Simulator = lazy(() => import("./pages/admin/Simulator"));
const Customers = lazy(() => import("./pages/admin/Customers"));
const CustomerDetail = lazy(() => import("./pages/admin/CustomerDetail"));
const Blacklist = lazy(() => import("./pages/admin/Blacklist"));
const AuditLog = lazy(() => import("./pages/admin/AuditLog"));

function PageFallback() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-10 w-64" />
      <div className="grid gap-4 md:grid-cols-3"><Skeleton className="h-32" /><Skeleton className="h-32" /><Skeleton className="h-32" /></div>
      <Skeleton className="h-80" />
    </div>
  );
}


function Guard({ role, children }) {
  const { session } = useAuth();
  if (!session) return <Navigate to="/login" replace />;
  if (session.role !== role) return <Navigate to={homeFor(session.role)} replace />;
  return children;
}

const lazyEl = (C) => <Suspense fallback={<PageFallback />}><C /></Suspense>;

export default function App() {
  return (
    <>
      <AlertToastStack />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />

        <Route element={<Guard role="user"><Layout /></Guard>}>
          <Route path="/dashboard" element={lazyEl(Dashboard)} />
          <Route path="/transfer" element={lazyEl(Transfer)} />
          <Route path="/simulate" element={lazyEl(SimulatePurchase)} />
          <Route path="/cards" element={lazyEl(Cards)} />
          <Route path="/transactions" element={lazyEl(Transactions)} />
          <Route path="/alerts" element={lazyEl(Alerts)} />
          <Route path="/security" element={lazyEl(Security)} />
        </Route>

        <Route element={<Guard role="admin"><Layout /></Guard>}>
          <Route path="/admin" element={lazyEl(Overview)} />
          <Route path="/admin/map" element={lazyEl(FraudMap)} />
          <Route path="/admin/cases" element={lazyEl(CaseQueue)} />
          <Route path="/admin/rules" element={lazyEl(RuleBuilder)} />
          <Route path="/admin/simulator" element={lazyEl(Simulator)} />
          <Route path="/admin/customers" element={lazyEl(Customers)} />
          <Route path="/admin/customers/:id" element={lazyEl(CustomerDetail)} />
          <Route path="/admin/blacklist" element={lazyEl(Blacklist)} />
          <Route path="/admin/audit" element={lazyEl(AuditLog)} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
