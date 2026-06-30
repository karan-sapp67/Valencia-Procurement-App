import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate } from "react-router-dom";
import { AlertCircle, ArrowRight, Building2, CheckCircle2, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../features/auth/AuthProvider";
import { DEPARTMENT_OPTIONS, isAllowedDepartment, isValenciaNutritionEmail, normalizeAccountEmail } from "../lib/projectHeads";
import { Button } from "../components/ui/button";
import { Field, Input, Label, Select } from "../components/ui/field";
import { SignaturePad } from "../components/SignaturePad";
import type { SignatureRecord } from "../types";

const emailSchema = z.string().transform(normalizeAccountEmail).pipe(z.string().email());

const schema = z.object({
  email: emailSchema,
  password: z.string().min(6, "Use at least 6 characters"),
  displayName: z.string().optional(),
  department: z.string().optional(),
});

type LoginForm = z.infer<typeof schema>;

function authErrorMessage(error: unknown, mode: "login" | "register" | "reset") {
  const code = typeof error === "object" && error && "code" in error ? String((error as { code?: string }).code) : "";
  const message = error instanceof Error ? error.message : "";

  if (code.includes("email-already-in-use")) {
    return "This email still exists in Firebase Authentication. If you deleted only the Firestore user profile, also delete the Authentication user, or sign in/reset the password.";
  }
  if (code.includes("operation-not-allowed")) {
    return mode === "reset"
      ? "Password reset is not enabled in Firebase Authentication. Enable Email/Password sign-in in Firebase."
      : "Employee account creation is not enabled in Firebase Authentication. Enable Email/Password sign-in in Firebase.";
  }
  if (code.includes("weak-password")) return "Use a stronger password with at least 6 characters.";
  if (code.includes("invalid-email")) return "Enter a valid employee email address.";
  if (code.includes("network-request-failed")) return "Network error while connecting to Firebase. Check your internet connection and try again.";
  if (code.includes("too-many-requests")) return "Too many attempts. Please wait a few minutes and try again.";
  if (code.includes("unauthorized-continue-uri")) return "Add this website domain to Firebase Authentication authorized domains, then try forgot password again.";
  if (code.includes("permission-denied")) {
    return "Firebase blocked employee profile creation. Replace the deny-all Firestore rule with the app rules that allow signed-in users to create their own users profile.";
  }
  if (mode === "reset" && code.includes("user-not-found")) {
    return "No account exists for this email address.";
  }
  if (code.includes("invalid-credential") || code.includes("wrong-password") || code.includes("user-not-found")) {
    return "Invalid email or password. Create an employee account first or use existing credentials.";
  }
  if (message) return message;
  if (mode === "reset") return "Password reset email could not be sent.";
  return mode === "register" ? "Employee account could not be created." : "Sign-in failed.";
}

export default function LoginPage() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [loading, setLoading] = useState(false);
  const [formMessage, setFormMessage] = useState("");
  const [formMessageType, setFormMessageType] = useState<"error" | "success">("error");
  const [showPassword, setShowPassword] = useState(false);
  const [signature, setSignature] = useState<SignatureRecord | undefined>();
  const navigate = useNavigate();
  const { signIn, register, resetPassword } = useAuth();
  const {
    register: formRegister,
    handleSubmit,
    getValues,
    setValue,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: "",
      password: "",
      displayName: "",
      department: "",
    },
  });

  function clearFormMessage() {
    setFormMessage("");
    setFormMessageType("error");
  }

  function showFormError(message: string) {
    setFormMessageType("error");
    setFormMessage(message);
    toast.error(message);
  }

  function showFormSuccess(message: string) {
    setFormMessageType("success");
    setFormMessage(message);
    toast.success(message);
  }

  async function submit(values: LoginForm) {
    clearFormMessage();
    const email = normalizeAccountEmail(values.email);
    const department = values.department?.trim() ?? "";
    setValue("email", email, { shouldValidate: true });

    if (mode === "register" && !values.displayName?.trim()) {
      showFormError("Name is required to create an employee account.");
      return;
    }
    if (mode === "register" && !isValenciaNutritionEmail(email)) {
      showFormError("Use your @valencianutrition.com email to create an account.");
      return;
    }
    if (mode === "register" && !isAllowedDepartment(department)) {
      showFormError("Select a valid department.");
      return;
    }
    if (mode === "register" && !signature?.dataUrl) {
      showFormError("Signature is required to create an employee account.");
      return;
    }

    setLoading(true);
    try {
      if (mode === "register") {
        await register(email, values.password, values.displayName || email.split("@")[0], department, signature!);
        setSignature(undefined);
        setMode("login");
        navigate("/login", { replace: true });
        showFormSuccess("Account created. Sign in with the same email and password.");
        return;
      }

      const profile = await signIn(email, values.password);
      navigate(profile.role === "admin" ? "/admin" : "/dashboard");
    } catch (error) {
      console.error(error);
      showFormError(authErrorMessage(error, mode));
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword() {
    showFormError("Contact The IT Team");
  }

  return (
    <div className="grid min-h-screen place-items-center bg-background px-3 py-6 sm:px-4 sm:py-8">
      <main className="w-full max-w-md rounded-lg border border-outline-variant bg-white p-5 shadow-soft sm:p-6 md:p-8">
        <div className="mb-6 text-center sm:mb-8">
          <div className="mx-auto mb-4 grid size-14 place-items-center rounded-xl bg-secondary-container text-primary sm:size-16 sm:rounded-2xl">
            <Building2 className="size-9" />
          </div>
          <h1 className="text-3xl font-bold text-on-surface sm:text-4xl">ProcureTrack</h1>
          <p className="mt-2 text-sm text-secondary">Sign in to manage procurement comparisons.</p>
        </div>

        <form className="space-y-5" onSubmit={(event) => void handleSubmit(submit)(event)}>
          {formMessage ? (
            <div
              role="alert"
              className={`flex gap-2 rounded-md border p-3 text-sm text-on-surface ${
                formMessageType === "success"
                  ? "border-tertiary bg-tertiary-fixed/30"
                  : "border-error bg-error-container/50"
              }`}
            >
              {formMessageType === "success" ? (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-tertiary" />
              ) : (
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-error" />
              )}
              <p>{formMessage}</p>
            </div>
          ) : null}

          {mode === "register" ? (
            <Field>
              <Label htmlFor="displayName">Name</Label>
              <Input id="displayName" placeholder="Your name" {...formRegister("displayName")} />
            </Field>
          ) : null}

          {mode === "register" ? (
            <Field>
              <Label htmlFor="department">Department</Label>
              <div className="relative">
                <Building2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-secondary" />
                <Select id="department" className="pl-9" {...formRegister("department")}>
                  <option value="">Select department</option>
                  {DEPARTMENT_OPTIONS.map((department) => (
                    <option key={department} value={department}>{department}</option>
                  ))}
                </Select>
              </div>
            </Field>
          ) : null}

          <Field>
            <Label htmlFor="email">Email address</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-secondary" />
              <Input id="email" type="email" inputMode="email" autoComplete="email" className="pl-9" placeholder="name@valencianutrition.com" {...formRegister("email")} />
            </div>
            {errors.email ? <p className="text-xs text-error">{errors.email.message}</p> : null}
          </Field>

          <Field>
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              {mode === "login" ? (
                <button type="button" className="text-xs font-semibold text-primary" onClick={() => void handleForgotPassword()}>
                  Forgot password?
                </button>
              ) : null}
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-secondary" />
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                className="pl-9 pr-10"
                placeholder="********"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                {...formRegister("password")}
              />
              <button
                type="button"
                className="focus-ring absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-secondary hover:bg-surface-container-low"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((visible) => !visible)}
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            {errors.password ? <p className="text-xs text-error">{errors.password.message}</p> : null}
          </Field>

          {mode === "register" ? (
            <Field>
              <Label>Signature</Label>
              <SignaturePad
                employeeName={getValues("displayName") || getValues("email") || "Employee"}
                onChange={setSignature}
              />
            </Field>
          ) : null}

          <Button className="w-full" size="lg" disabled={loading}>
            {mode === "login" ? "Sign In" : "Create Account"}
            <ArrowRight className="size-4" />
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-secondary">
          {mode === "login" ? "New workspace user?" : "Already have an account?"}{" "}
          <button
            type="button"
            className="font-semibold text-primary"
            onClick={() => {
              clearFormMessage();
              setSignature(undefined);
              setMode(mode === "login" ? "register" : "login");
            }}
          >
            {mode === "login" ? "Create an account" : "Sign in"}
          </button>
        </p>
      </main>
    </div>
  );
}
