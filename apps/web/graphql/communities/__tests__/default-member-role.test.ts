/**
 * @jest-environment node
 */

import { createCommunity, joinCommunity, updateCommunity } from "../logic";
import CommunityModel from "@models/Community";
import MembershipModel from "@models/Membership";
import PaymentPlanModel from "@models/PaymentPlan";
import PageModel from "@models/Page";
import DomainModel from "@models/Domain";
import UserModel from "@models/User";
import constants from "@/config/constants";
import { responses } from "@/config/strings";
import { Constants } from "@courselit/common-models";

jest.mock("@/services/queue");
jest.mock("nanoid", () => ({
    nanoid: () => Math.random().toString(36).substring(7),
}));
jest.unmock("@courselit/utils");

const PREFIX = `comm-role-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
const id = (suffix: string) => `${PREFIX}-${suffix}`;

describe("Community default member role", () => {
    let domain: any;
    let adminCtx: any;
    let studentCtx: any;
    let communityId: string;

    beforeAll(async () => {
        domain = await DomainModel.create({
            name: id("domain"),
            email: `${id("domain")}@example.com`,
        });
        const createUser = (name: string, permissions: string[]) =>
            UserModel.create({
                domain: domain._id,
                userId: id(name),
                email: `${id(name)}@example.com`,
                name,
                permissions,
                active: true,
                unsubscribeToken: id(`unsub-${name}`),
            });
        const admin = await createUser("admin", [
            constants.permissions.manageCommunity,
        ]);
        const student = await createUser("student", []);
        adminCtx = { user: admin, subdomain: domain };
        studentCtx = { user: student, subdomain: domain };

        const plan = {
            domain: domain._id,
            userId: admin.userId,
            type: Constants.PaymentPlanType.FREE,
        };
        await PaymentPlanModel.create({
            ...plan,
            planId: id("internal-plan"),
            entityId: "internal",
            entityType: Constants.MembershipEntityType.COURSE,
            name: constants.internalPaymentPlanName,
            internal: true,
        });
        const community = await createCommunity({
            name: id("community"),
            ctx: adminCtx,
        });
        communityId = community.communityId;
        await PaymentPlanModel.create({
            ...plan,
            planId: id("free-plan"),
            entityId: communityId,
            entityType: Constants.MembershipEntityType.COMMUNITY,
            name: "Free",
        });
        await CommunityModel.updateOne({ communityId }, { enabled: true });
    });

    afterEach(async () => {
        await MembershipModel.deleteMany({
            domain: domain._id,
            userId: id("student"),
        });
    });

    afterAll(async () => {
        const filter = { domain: domain._id };
        await CommunityModel.deleteMany(filter);
        await MembershipModel.deleteMany(filter);
        await PaymentPlanModel.deleteMany(filter);
        await PageModel.deleteMany(filter);
        await UserModel.deleteMany(filter);
        await DomainModel.deleteOne({ _id: domain._id });
    });

    const join = () =>
        joinCommunity({
            id: communityId,
            joiningReason: "",
            ctx: studentCtx,
        } as any) as any;

    it("lets new members post unless configured otherwise", async () => {
        expect((await join()).role).toBe(Constants.MembershipRole.POST);
    });

    it("gives new members the configured role", async () => {
        const updated = await updateCommunity({
            id: communityId,
            defaultMemberRole: Constants.MembershipRole.COMMENT,
            ctx: adminCtx,
        });
        expect(updated.defaultMemberRole).toBe(
            Constants.MembershipRole.COMMENT,
        );
        expect((await join()).role).toBe(Constants.MembershipRole.COMMENT);
    });

    it("does not allow moderator as the default role", async () => {
        await expect(
            updateCommunity({
                id: communityId,
                defaultMemberRole: Constants.MembershipRole.MODERATE,
                ctx: adminCtx,
            }),
        ).rejects.toThrow(responses.invalid_input);
    });
});
