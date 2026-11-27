import type { AtsAdapter, AtsProvider } from "../domain/types.js";
import { ashbyAdapter } from "./ashby.js";
import { greenhouseAdapter } from "./greenhouse.js";
import { leverAdapter } from "./lever.js";

const ADAPTERS: Record<AtsProvider, AtsAdapter> = {
  greenhouse: greenhouseAdapter,
  ashby: ashbyAdapter,
  lever: leverAdapter,
};

export function getAdapter(provider: AtsProvider): AtsAdapter {
  return ADAPTERS[provider];
}
