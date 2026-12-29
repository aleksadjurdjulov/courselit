import { Media } from "./media";
import { MembershipRole } from "./membership";
import { TextEditorContent } from "./text-editor-content";

export type CommunityDefaultMemberRole = Exclude<MembershipRole, "moderate">;

export interface Community {
    communityId: string;
    name: string;
    slug: string;
    description: TextEditorContent;
    banner: TextEditorContent | null;
    categories: string[];
    enabled: boolean;
    joiningReasonText?: string;
    pageId: string;
    products: string[];
    autoAcceptMembers: boolean;
    defaultMemberRole?: CommunityDefaultMemberRole;
    defaultPaymentPlan?: string;
    featuredImage?: Media;
    membersCount: number;
}
