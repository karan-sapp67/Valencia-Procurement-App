import { useState, useRef } from "react";
import { Camera, Edit2, Save, User, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../features/auth/AuthProvider";
import { DEPARTMENT_OPTIONS, isAllowedDepartment, isValenciaNutritionEmail, safeDepartment } from "../lib/projectHeads";
import { Badge } from "../components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Field, Input, Label, Select } from "../components/ui/field";
import { initials } from "../lib/utils";

type ProfileFormData = {
  displayName: string;
  email: string;
  department: string;
  photoURL: string;
};

export default function SettingsPage() {
  const { profile, updateProfileData } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [formData, setFormData] = useState<ProfileFormData>({
    displayName: profile?.displayName || "",
    email: profile?.email || "",
    department: safeDepartment(profile?.department),
    photoURL: profile?.photoURL || "",
  });

  async function handleSave() {
    if (!profile) return;
    const email = profile.email;
    if (profile.role !== "admin" && !isValenciaNutritionEmail(email)) {
      toast.error("Use your @valencianutrition.com email.");
      return;
    }
    if (!isAllowedDepartment(formData.department)) {
      toast.error("Select a valid department.");
      return;
    }

    setLoading(true);
    try {
      await updateProfileData({ ...formData, email, department: safeDepartment(formData.department) });
      toast.success("Profile updated successfully");
      setIsEditing(false);
    } catch (error) {
      console.error(error);
      toast.error("Failed to update profile");
    } finally {
      setLoading(false);
    }
  }

  const handleCancel = () => {
    setFormData({
      displayName: profile?.displayName || "",
      email: profile?.email || "",
      department: safeDepartment(profile?.department),
      photoURL: profile?.photoURL || "",
    });
    setIsEditing(false);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 1024 * 1024) {
        toast.error("Image size should be less than 1MB");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData({ ...formData, photoURL: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="max-w-4xl space-y-6 pb-24 md:pb-0">
      <div>
        <p className="text-sm text-secondary">Workspace settings</p>
        <h1 className="text-3xl font-bold leading-tight text-on-surface sm:text-4xl">Settings</h1>
      </div>

      <Card>
        <CardHeader className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <CardTitle className="flex items-center gap-2">
            <User className="size-5" />
            User Profile
          </CardTitle>
          {!isEditing ? (
            <Button size="sm" variant="secondary" className="w-full sm:w-auto" onClick={() => setIsEditing(true)}>
              <Edit2 className="size-4" />
              Edit Profile
            </Button>
          ) : (
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
              <Button size="sm" variant="ghost" className="w-full sm:w-auto" onClick={handleCancel} disabled={loading}>
                <X className="size-4" />
                Cancel
              </Button>
              <Button size="sm" className="w-full sm:w-auto" onClick={() => void handleSave()} disabled={loading}>
                <Save className="size-4" />
                {loading ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          )}
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-6 md:flex-row md:gap-8">
            <div className="flex flex-col items-center gap-4">
              <div className="relative group">
                <div className="grid size-32 place-items-center overflow-hidden rounded-full border-2 border-primary bg-primary shadow-inner">
                  {formData.photoURL ? (
                    <img src={formData.photoURL} alt="Profile" className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-4xl font-bold text-white">
                      {initials(formData.displayName || "PT")}
                    </span>
                  )}
                </div>
                {isEditing && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute inset-0 flex flex-col items-center justify-center rounded-full bg-black/40 text-white opacity-0 transition-opacity group-hover:opacity-100"
                  >
                    <Camera className="size-6 mb-1" />
                    <span className="text-[10px] font-bold uppercase">Change</span>
                  </button>
                )}
                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  accept="image/*"
                  onChange={handleImageUpload}
                />
              </div>
            </div>

            <div className="grid min-w-0 flex-1 gap-6 sm:grid-cols-2">
              <Field>
                <Label>Full Name</Label>
                {isEditing ? (
                  <Input
                    value={formData.displayName}
                    onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
                    placeholder="Enter your full name"
                  />
                ) : (
                  <p className="mt-1 break-words font-semibold text-on-surface">{profile?.displayName}</p>
                )}
              </Field>

              <Field>
                <Label>Department</Label>
                {isEditing ? (
                  <Select
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                  >
                    {DEPARTMENT_OPTIONS.map((department) => (
                      <option key={department} value={department}>{department}</option>
                    ))}
                  </Select>
                ) : (
                  <p className="mt-1 break-words font-semibold text-on-surface">{profile?.department}</p>
                )}
              </Field>

              <Field className="sm:col-span-2">
                <Label>Email Address</Label>
                {isEditing ? (
                  <Input
                    value={formData.email}
                    readOnly
                    disabled
                    placeholder="name@valencianutrition.com"
                    type="email"
                  />
                ) : (
                  <p className="mt-1 break-all font-semibold text-on-surface">{profile?.email}</p>
                )}
              </Field>

              <div className="sm:col-span-2 border-t border-outline-variant pt-4 mt-2">
                <p className="text-xs font-semibold uppercase text-secondary">Account Role</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <Badge variant={profile?.role === "admin" ? "blue" : "neutral"}>{profile?.role}</Badge>
                  <p className="text-[10px] text-secondary italic">Assigned by organization.</p>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

    </div>
  );
}
