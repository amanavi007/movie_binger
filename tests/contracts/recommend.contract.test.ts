import { registry } from "@/lib/contracts/registry";
import { describeRecommendContract } from "./recommend.contract";

describeRecommendContract(() => registry.recommend);
