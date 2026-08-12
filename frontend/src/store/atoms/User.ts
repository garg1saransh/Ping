import { atom } from "recoil";

export const userState = atom({
  key: "userState",
  default: {
    id: "",
    email: "",
    username: "",
    name: "",
    profile: "",
    about: "",
    lastSeen: null as string | Date | null,
  },
});
