import { useState, useEffect, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { usePhones } from "@/hooks/use-phones";
import { Dashboard } from "@/components/Dashboard";
import { PhoneForm, FormSubmitData } from "@/components/PhoneForm";
import { SalesHistory } from "@/components/SalesHistory";
import { BottomNav, AdminTab } from "@/components/BottomNav";
import { Phone } from "@/hooks/types";
import { motion, AnimatePresence } from "framer-motion";
import { LogOut, Settings } from "lucide-react";
import {
  CurrencyProvider,
  useCurrency,
  DEFAULT_RATE,
  RATE_KEY,
} from "@/contexts/currency-context";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { DataBackupPanel } from "@/components/DataBackupPanel";
import { ClerkProvider, SignIn, SignUp, useAuth, useClerk } from "@clerk/react";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { shadcn } from "@clerk/themes";
import {
  Redirect,
  Route,
  Router as WouterRouter,
  Switch,
  useLocation,
} from "wouter";
import { checkAdminAccess } from "@workspace/api-client-react";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
const clerkPublishableKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

if (!clerkPublishableKey) {
  throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY");
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
    socialButtonsPlacement: "top" as const,
    socialButtonsVariant: "blockButton" as const,
  },
  variables: {
    colorPrimary: "#08b8d1",
    colorForeground: "#f5f5f5",
    colorMutedForeground: "#a1a1aa",
    colorDanger: "#f87171",
    colorBackground: "#101012",
    colorInput: "#171719",
    colorInputForeground: "#f5f5f5",
    colorNeutral: "#f5f5f5",
    fontFamily: "Inter, system-ui, sans-serif",
    borderRadius: "0.75rem",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox:
      "bg-[#101012] rounded-2xl w-[440px] max-w-full overflow-hidden border border-white/10",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    headerTitle: "text-foreground font-black tracking-tight",
    headerSubtitle: "text-muted-foreground",
    socialButtonsBlockButtonText: "text-foreground font-semibold",
    formFieldLabel: "text-foreground font-semibold",
    footerActionLink: "text-primary hover:underline",
    footerActionText: "text-muted-foreground",
    dividerText: "text-muted-foreground",
    formFieldInput:
      "bg-black/20 text-foreground border-white/15 placeholder:text-muted-foreground",
    formButtonPrimary: "font-semibold",
    alertText: "text-red-300",
  },
};

function AuthPageFrame({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-[100dvh] bg-background px-5 py-12 text-foreground">
      <section className="mx-auto flex min-h-[70dvh] max-w-lg flex-col items-center justify-center">
        <p className="mb-6 text-xs font-bold uppercase tracking-[0.2em] text-primary">
          BLACK FRAME MOBILE
        </p>
        {children}
      </section>
    </main>
  );
}

function AdminLoginPage() {
  const { isLoaded, isSignedIn } = useAuth();
  if (isLoaded && isSignedIn) {
    return <Redirect to="/dashboard.html" />;
  }

  return (
    <AuthPageFrame>
      <SignIn
        routing="path"
        path={`${basePath}/admin-login`}
        signUpUrl={`${basePath}/admin-signup`}
        appearance={clerkAppearance}
      />
    </AuthPageFrame>
  );
}

function AdminSignupPage() {
  const { isLoaded, isSignedIn } = useAuth();
  if (isLoaded && isSignedIn) {
    return <Redirect to="/dashboard.html" />;
  }

  return (
    <AuthPageFrame>
      <SignUp
        routing="path"
        path={`${basePath}/admin-signup`}
        signInUrl={`${basePath}/admin-login`}
        appearance={clerkAppearance}
      />
    </AuthPageFrame>
  );
}

function AccessMessage({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <main className="min-h-[100dvh] bg-background px-5 py-12 text-foreground">
      <section
        role="status"
        className="mx-auto flex min-h-[70dvh] max-w-lg flex-col justify-center"
      >
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-primary">
          BLACK FRAME MOBILE
        </p>
        <h1 className="text-3xl font-black tracking-tight">{title}</h1>
        <p className="mt-4 leading-6 text-muted-foreground">{message}</p>
        {action && <div className="mt-6">{action}</div>}
      </section>
    </main>
  );
}

function RequestAdminAccessPage() {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const { signOut } = useClerk();
  const [accessState, setAccessState] = useState<
    "checking" | "authorized" | "forbidden" | "unauthenticated" | "error"
  >("checking");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;

    let active = true;
    setAccessState("checking");
    void checkAdminAccess()
      .then((result) => {
        if (active) {
          setAccessState(result.authorized ? "authorized" : "forbidden");
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        const status =
          typeof error === "object" &&
          error !== null &&
          "status" in error &&
          typeof error.status === "number"
            ? error.status
            : undefined;
        setAccessState(
          status === 401
            ? "unauthenticated"
            : status === 403
              ? "forbidden"
              : "error",
        );
      });

    return () => {
      active = false;
    };
  }, [isLoaded, isSignedIn, userId, retryCount]);

  if (!isLoaded) {
    return (
      <AccessMessage
        title="Vérification de la session"
        message="Clerk vérifie l’état de votre session."
      />
    );
  }

  if (!isSignedIn) {
    return <Redirect to="/admin-login" />;
  }

  if (accessState === "checking") {
    return (
      <AccessMessage
        title="Vérification des droits Admin"
        message="L’API vérifie la session Clerk et l’autorisation serveur."
      />
    );
  }

  if (accessState === "forbidden") {
    return (
      <AccessMessage
        title="Accès Admin refusé"
        message="Votre session est authentifiée, mais votre identifiant Clerk n’est pas autorisé par la configuration serveur."
        action={
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              void signOut({ redirectUrl: `${basePath}/admin-login` })
            }
          >
            Changer de compte
          </Button>
        }
      />
    );
  }

  if (accessState === "unauthenticated") {
    return (
      <AccessMessage
        title="Session non vérifiée"
        message="L’API n’a pas accepté la session Clerk. Aucun accès Admin n’est ouvert."
        action={
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              void signOut({ redirectUrl: `${basePath}/admin-login` })
            }
          >
            Se reconnecter
          </Button>
        }
      />
    );
  }

  if (accessState === "error") {
    return (
      <AccessMessage
        title="Vérification indisponible"
        message="L’autorisation serveur n’a pas pu être vérifiée. L’accès Admin reste fermé."
        action={
          <Button
            type="button"
            onClick={() => setRetryCount((count) => count + 1)}
          >
            Réessayer
          </Button>
        }
      />
    );
  }

  return (
    <CurrencyProvider>
      <AdminApp />
    </CurrencyProvider>
  );
}

function RootRedirect() {
  const { isLoaded, isSignedIn } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isLoaded) return;
    if (isSignedIn) {
      setLocation("/dashboard.html", { replace: true });
      return;
    }
    window.location.replace(`${basePath}/index.html`);
  }, [isLoaded, isSignedIn, setLocation]);

  return (
    <AccessMessage
      title="BLACK FRAME MOBILE"
      message="Ouverture de l’espace demandé…"
    />
  );
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  const stripBase = (path: string) =>
    basePath && path.startsWith(basePath)
      ? path.slice(basePath.length) || "/"
      : path;

  return (
    <ClerkProvider
      publishableKey={clerkPublishableKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/admin-login`}
      signUpUrl={`${basePath}/admin-signup`}
      localization={{
        signIn: {
          start: {
            title: "Connexion Admin",
            subtitle: "Connectez-vous avec un compte autorisé.",
          },
        },
        signUp: {
          start: {
            title: "Créer un compte",
            subtitle: "La création d’un compte ne donne pas de droits Admin.",
          },
        },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <Switch>
        <Route path="/" component={RootRedirect} />
        <Route path="/admin-login/*?" component={AdminLoginPage} />
        <Route path="/admin-signup/*?" component={AdminSignupPage} />
        <Route path="/dashboard.html" component={RequestAdminAccessPage} />
        <Route component={RequestAdminAccessPage} />
      </Switch>
    </ClerkProvider>
  );
}

function AdminApp() {
  const { phones, addPhone, updatePhone, deletePhone, markAsSold } = usePhones();
  const { signOut } = useClerk();
  const [tab, setTab] = useState<AdminTab>("dashboard");
  const [editingPhone, setEditingPhone] = useState<Phone | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const { rate, updateRate } = useCurrency();
  const [rateInput, setRateInput] = useState(String(rate));

  useEffect(() => {
    document.documentElement.classList.add("dark");
  }, []);

  useEffect(() => {
    setRateInput(String(rate));
  }, [rate]);

  const handleEdit = (phone: Phone) => {
    setEditingPhone(phone);
    setTab("form");
  };

  const handleAddSubmit = (data: FormSubmitData) => {
    if (editingPhone) {
      updatePhone(editingPhone.id, data);
    } else {
      addPhone(data);
    }
    setEditingPhone(null);
    setTab("dashboard");
  };

  const handleCancel = () => {
    setEditingPhone(null);
    setTab("dashboard");
  };

  const handleLogout = () => {
    void signOut({ redirectUrl: `${basePath}/index.html` || "/index.html" });
  };

  const handleSaveRate = () => {
    const r = Number(rateInput);
    if (!isNaN(r) && r > 0) {
      updateRate(r);
      setShowSettings(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full bg-background text-foreground flex flex-col relative selection:bg-primary/30">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-xl border-b border-white/5 px-4 py-3 w-full">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex flex-col items-start">
            <h1 className="text-lg font-black tracking-tight leading-none">BLACK FRAME</h1>
            <span className="text-[10px] uppercase tracking-[0.18em] text-primary font-bold mt-0.5">
              Mobile Admin
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowSettings(true)}
              className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-primary transition-colors px-2.5 py-2 rounded-lg hover:bg-primary/10 border border-transparent hover:border-primary/20"
              title="Paramètres"
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">1&nbsp;$&nbsp;=&nbsp;{Number(rate).toLocaleString("fr-FR")}&nbsp;CDF</span>
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-red-400 transition-colors px-2.5 py-2 rounded-lg hover:bg-red-500/10 border border-transparent hover:border-red-500/20"
              title="Se déconnecter"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Déconnexion</span>
            </button>
          </div>
        </div>
      </header>

      {/* Settings dialog */}
      <Dialog open={showSettings} onOpenChange={setShowSettings}>
        <DialogContent className="w-[90vw] max-w-sm rounded-2xl bg-[#141416] border-white/10">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings className="w-4 h-4 text-primary" />
              Taux de change
            </DialogTitle>
            <DialogDescription className="text-muted-foreground text-sm">
              Définissez le taux utilisé pour convertir CDF en dollars.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4 mt-2">
            <DataBackupPanel />
            <div className="flex flex-col gap-2">
              <label className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">
                1 USD = ? CDF
              </label>
              <Input
                type="number"
                inputMode="numeric"
                value={rateInput}
                onChange={e => setRateInput(e.target.value)}
                className="h-12 bg-white/5 border-white/10 text-base font-bold text-primary focus-visible:ring-primary"
                placeholder="Ex: 2500"
              />
              <p className="text-[11px] text-muted-foreground">
                Taux actuel : 1 $ = {Number(rate).toLocaleString("fr-FR")} CDF
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                onClick={handleSaveRate}
                className="flex-1 h-11 font-bold"
              >
                Enregistrer
              </Button>
              <Button
                variant="outline"
                onClick={() => { setRateInput(String(DEFAULT_RATE)); updateRate(DEFAULT_RATE); setShowSettings(false); }}
                className="h-11 border-white/10 bg-transparent text-white hover:bg-white/5"
              >
                Reset ({DEFAULT_RATE})
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Main content */}
      <main className="flex-1 w-full">
        <AnimatePresence mode="wait">
          {tab === "dashboard" && (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.18 }}
            >
              <Dashboard
                phones={phones}
                onEdit={handleEdit}
                onDelete={deletePhone}
                onMarkSold={markAsSold}
              />
            </motion.div>
          )}

          {tab === "form" && (
            <motion.div
              key="form"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 16 }}
              transition={{ duration: 0.18 }}
            >
              <PhoneForm
                initialData={editingPhone}
                onSubmit={handleAddSubmit}
                onCancel={handleCancel}
              />
            </motion.div>
          )}

          {tab === "history" && (
            <motion.div
              key="history"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 16 }}
              transition={{ duration: 0.18 }}
            >
              <SalesHistory phones={phones} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <BottomNav
        currentTab={tab}
        onChange={t => {
          if (t !== "form") setEditingPhone(null);
          setTab(t);
        }}
      />

      <Toaster theme="dark" position="top-center" />
    </div>
  );
}

function App() {
  return (
    <WouterRouter base={basePath}>
      <ClerkProviderWithRoutes />
    </WouterRouter>
  );
}

export default App;
