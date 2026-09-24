import { registry } from "@/lib/contracts/registry";
import { describeEmitContract } from "./emit.contract";

describeEmitContract(() => registry.emitLibraryEvent);
