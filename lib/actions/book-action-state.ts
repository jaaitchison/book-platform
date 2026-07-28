export type BookActionState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: {
    confirmationTitle?: string[];
  };
};

export const initialBookActionState: BookActionState = {
  status: "idle",
};