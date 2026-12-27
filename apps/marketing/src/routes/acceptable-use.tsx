import { createFileRoute } from "@tanstack/react-router";
import policy from "../../../../docs/legal/launch/acceptable-use-policy.md?raw";
import { LegalDocument } from "../components/LegalDocument";

export const Route = createFileRoute("/acceptable-use")({
  component: () => <LegalDocument source={policy} />,
});
