import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { authService } from "@/services/auth.service";
import { ordersService, CreateOrderInput } from "@/services/orders.service";
import { canNavigateBack } from "@/lib/nav";
import type { MedInfo, Order, User } from "@/types";

type NewOrder = Omit<CreateOrderInput, "userId">;

interface Ctx {
  user: User | null;
  ready: boolean;
  authOpen: boolean;
  openAuth: () => void;
  closeAuth: () => void;
  login: (phone: string, password: string) => Promise<void>;
  register: (d: Parameters<typeof authService.register>[0]) => Promise<void>;
  resendRegistrationOtp: (phone: string) => Promise<void>;
  verifyRegistrationOtp: (phone: string, code: string) => Promise<void>;
  logout: () => void;
  updateProfile: (p: {
    name?: string;
    district?: string;
    photo?: string;
    setupDone?: boolean;
    info?: MedInfo;
  }) => Promise<void>;
  saveOrder: (o: NewOrder) => Promise<Order>;
}

const AuthContext = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const authOpen = searchParams.get("auth") === "1";

  useEffect(() => {
    let active = true;
    void authService
      .restore()
      .then((restoredUser) => {
        if (active) setUser(restoredUser);
      })
      .catch((error: unknown) => {
        console.error("Could not restore the authenticated user session.", error);
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  function openAuth() {
    if (searchParams.get("auth") === "1") return;
    const next = new URLSearchParams(searchParams);
    next.set("auth", "1");
    setSearchParams(next);
  }

  function closeAuth() {
    if (searchParams.get("auth") === "1" && canNavigateBack()) {
      navigate(-1);
    } else if (searchParams.get("auth") === "1") {
      const next = new URLSearchParams(searchParams);
      next.delete("auth");
      setSearchParams(next, { replace: true });
    }
  }

  const value: Ctx = {
    user,
    ready,
    authOpen,
    openAuth,
    closeAuth,
    login: async (p, pw) => {
      setUser(await authService.login(p, pw));
      closeAuth();
    },
    register: async (d) => {
      await authService.register(d);
    },
    resendRegistrationOtp: async (phone) => {
      await authService.resendRegistrationOtp(phone);
    },
    verifyRegistrationOtp: async (phone, code) => {
      setUser(await authService.verifyRegistrationOtp(phone, code));
      closeAuth();
    },
    logout: () => {
      authService.logout();
      setUser(null);
    },
    updateProfile: async (p) => {
      if (user) {
        setUser(await authService.updateProfile(p));
      }
    },
    saveOrder: async (o) => {
      return await ordersService.add({
        ...o,
        userId: user?.id,
      });
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const c = useContext(AuthContext);
  if (!c) throw new Error("useAuth must be used inside AuthProvider");
  return c;
}
