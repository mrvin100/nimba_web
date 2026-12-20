import { toast } from "sonner";

/** What an invitation or a password reset answers with when e-mail is off. */
interface WithSetPasswordPath {
  email: string;
  setPasswordPath?: string | null;
}

/**
 * The success notice of an invitation or a reset. With e-mail on, the link went by
 * e-mail. With e-mail off (the desktop server on a laptop has none), the notice
 * holds the activation link and a button to copy it, for the admin to hand over.
 */
export function announceSetPasswordLink(user: WithSetPasswordPath, sentMessage: string): void {
  if (!user.setPasswordPath) {
    toast.success(sentMessage);
    return;
  }
  const link = `${window.location.origin}${user.setPasswordPath}`;
  toast.success(`Lien d’activation de ${user.email}`, {
    description: `Transmettez-le à la personne : ${link}`,
    duration: Infinity,
    closeButton: true,
    action: {
      label: "Copier le lien",
      onClick: () => {
        void navigator.clipboard.writeText(link).then(() => toast.success("Lien copié"));
      },
    },
  });
}
