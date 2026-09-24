import { registry } from "@/lib/contracts/registry";
import { describeTasteContract } from "./taste.contract";

describeTasteContract(() => registry.getTasteProfile);
