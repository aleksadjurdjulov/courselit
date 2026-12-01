/**
 * @jest-environment node
 */

jest.mock("nanoid", () => ({
    nanoid: () => Math.random().toString(36).substring(2),
}));

jest.mock("../../notifications/logic", () => ({
    seedNotificationPreferencesForUser: jest.fn(),
}));

jest.mock("@/lib/record-activity", () => ({
    recordActivity: jest.fn(),
}));

jest.mock("@/lib/trigger-sequences", () => ({
    triggerSequences: jest.fn(),
}));

jest.mock("@/lib/auto-join-free-communities", () => ({
    autoJoinUserToFreeCommunities: jest.fn(),
}));

jest.mock("@/services/queue", () => ({
    addMailJob: jest.fn(),
}));

import mongoose from "mongoose";
import {
    finalizeUserCreation,
    getCertificate,
    getUser,
    getUserContent,
    updateUser,
    findMembership,
    inviteCustomer,
    inviteCustomerToAllPublishedProducts,
    createUser,
} from "../logic";
import CertificateModel from "@models/Certificate";
import UserModel from "@models/User";
import CourseModel from "@models/Course";
import CertificateTemplateModel from "@models/CertificateTemplate";
import { responses } from "@/config/strings";
import Domain from "@models/Domain";
import PageModel from "@models/Page";
import MembershipModel from "@models/Membership";
import CommunityModel from "@models/Community";
import PaymentPlanModel from "@models/PaymentPlan";
import { Constants, UIConstants } from "@courselit/common-models";
import { seedNotificationPreferencesForUser } from "../../notifications/logic";
import { recordActivity } from "@/lib/record-activity";
import { triggerSequences } from "@/lib/trigger-sequences";
import { autoJoinUserToFreeCommunities } from "@/lib/auto-join-free-communities";
import { addMailJob } from "@/services/queue";
import constants from "@/config/constants";

const seedNotificationPreferencesForUserMock =
    seedNotificationPreferencesForUser as jest.Mock;
const recordActivityMock = recordActivity as jest.Mock;
const triggerSequencesMock = triggerSequences as jest.Mock;
const autoJoinUserToFreeCommunitiesMock =
    autoJoinUserToFreeCommunities as jest.Mock;

describe("getUser", () => {
    const domainId = new mongoose.Types.ObjectId();

    it("returns null for anonymous current-user lookups", async () => {
        const result = await getUser(null, {
            subdomain: {
                _id: domainId,
            },
            user: null,
        } as any);

        expect(result).toBeNull();
    });
});

describe("updateUser", () => {
    const domainId = new mongoose.Types.ObjectId();
    const ownerEmail = "owner-permissions@example.com";

    const ctx = {
        subdomain: {
            _id: domainId,
            email: ownerEmail,
            tags: [],
            save: jest.fn(),
        },
        user: {
            userId: "admin",
            email: "admin@example.com",
            permissions: [UIConstants.permissions.manageUsers],
        },
    } as any;

    afterEach(async () => {
        await UserModel.deleteMany({ domain: domainId });
        ctx.subdomain.tags = [];
        jest.clearAllMocks();
    });

    it("prevents changing permissions for the school owner", async () => {
        await UserModel.create({
            userId: "owner",
            email: ownerEmail,
            domain: domainId,
            permissions: [UIConstants.permissions.manageUsers],
        });

        await expect(
            updateUser(
                {
                    id: "owner",
                    permissions: [],
                },
                ctx,
            ),
        ).rejects.toThrow(responses.action_not_allowed);

        const owner = (await UserModel.findOne({
            userId: "owner",
            domain: domainId,
        }).lean()) as any;
        expect(owner?.permissions).toEqual([
            UIConstants.permissions.manageUsers,
        ]);
    });

    it("continues to allow non-permission updates for the school owner", async () => {
        await UserModel.create({
            userId: "owner",
            email: ownerEmail,
            name: "Old Owner",
            domain: domainId,
            active: true,
            permissions: [UIConstants.permissions.manageUsers],
        });

        await updateUser(
            {
                id: "owner",
                name: "Updated Owner",
            },
            ctx,
        );

        const owner = (await UserModel.findOne({
            userId: "owner",
            domain: domainId,
        }).lean()) as any;
        expect(owner?.name).toBe("Updated Owner");
        expect(owner?.permissions).toEqual([
            UIConstants.permissions.manageUsers,
        ]);
    });

    it("prevents deactivating the school owner", async () => {
        await UserModel.create({
            userId: "owner",
            email: ownerEmail,
            domain: domainId,
            active: true,
            permissions: [UIConstants.permissions.manageUsers],
        });

        await expect(
            updateUser(
                {
                    id: "owner",
                    active: false,
                },
                ctx,
            ),
        ).rejects.toThrow(responses.action_not_allowed);

        const owner = (await UserModel.findOne({
            userId: "owner",
            domain: domainId,
        }).lean()) as any;
        expect(owner?.active).toBe(true);
    });
});

describe("finalizeUserCreation", () => {
    const domainId = new mongoose.Types.ObjectId();

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it("should seed notification preferences and record user creation", async () => {
        const user = {
            userId: "user-123",
            subscribedToUpdates: false,
            domain: domainId,
        } as any;

        await finalizeUserCreation(user);

        expect(seedNotificationPreferencesForUserMock).toHaveBeenCalledWith({
            domain: domainId,
            userId: user.userId,
        });
        expect(recordActivityMock).toHaveBeenCalledTimes(1);
        expect(recordActivityMock).toHaveBeenCalledWith({
            domain: domainId,
            userId: user.userId,
            type: Constants.ActivityType.USER_CREATED,
            entityId: user.userId,
        });
        expect(triggerSequencesMock).not.toHaveBeenCalled();
        expect(autoJoinUserToFreeCommunitiesMock).toHaveBeenCalledWith({
            domainId,
            userId: user.userId,
        });
    });

    it("should trigger newsletter side effects for subscribed users", async () => {
        const user = {
            userId: "user-123",
            subscribedToUpdates: true,
            domain: domainId,
        } as any;

        await finalizeUserCreation(user);

        expect(triggerSequencesMock).toHaveBeenCalledWith({
            user,
            event: Constants.EventType.SUBSCRIBER_ADDED,
        });
        expect(recordActivityMock).toHaveBeenCalledTimes(2);
        expect(recordActivityMock).toHaveBeenNthCalledWith(2, {
            domain: domainId,
            userId: user.userId,
            type: Constants.ActivityType.NEWSLETTER_SUBSCRIBED,
            entityId: user.userId,
        });
    });

    it("should use explicit domain override when user domain is unavailable", async () => {
        const user = {
            userId: "user-123",
            subscribedToUpdates: false,
        } as any;

        await finalizeUserCreation(user, domainId.toString());

        expect(seedNotificationPreferencesForUserMock).toHaveBeenCalledWith({
            domain: domainId,
            userId: user.userId,
        });
        expect(recordActivityMock).toHaveBeenCalledWith({
            domain: domainId,
            userId: user.userId,
            type: Constants.ActivityType.USER_CREATED,
            entityId: user.userId,
        });
    });

    it("should pass the explicit domain override to sequence triggering", async () => {
        const user = {
            userId: "user-123",
            subscribedToUpdates: true,
        } as any;

        await finalizeUserCreation(user, domainId.toString());

        expect(triggerSequencesMock).toHaveBeenCalledWith({
            user: {
                ...user,
                domain: domainId,
            },
            event: Constants.EventType.SUBSCRIBER_ADDED,
        });
    });

    it("should handle mongoose document users with explicit domain override", async () => {
        const user = Object.create(mongoose.Document.prototype) as any;
        user.userId = "user-123";
        user.subscribedToUpdates = true;
        user.toObject = jest.fn().mockReturnValue({
            userId: "user-123",
            subscribedToUpdates: true,
        });

        await finalizeUserCreation(user, domainId);

        expect(user.toObject).toHaveBeenCalled();
        expect(triggerSequencesMock).toHaveBeenCalledWith({
            user: {
                userId: "user-123",
                subscribedToUpdates: true,
                domain: domainId,
            },
            event: Constants.EventType.SUBSCRIBER_ADDED,
        });
    });
});

describe("Certificate generation", () => {
    let mockCtx: any;
    let mockDomain: any;
    let testDomain: any;

    beforeAll(async () => {
        // Create a test domain
        testDomain = await Domain.create({
            name: "Test Domain",
            email: "test@example.com",
            settings: {
                logo: {
                    mediaId: "logo-123",
                    file: "logo.png",
                    originalFileName: "logo.png",
                    mimeType: "image/png",
                    size: 1024,
                    access: "public",
                },
            },
        });
    });

    beforeEach(() => {
        mockDomain = testDomain;

        mockCtx = {
            subdomain: mockDomain as any,
            user: {
                userId: "test-user",
                name: "Test User",
                email: "test@example.com",
                permissions: [],
            } as any,
            address: "https://test.com",
        } as any;
    });

    afterEach(async () => {
        // Clean up collections after each test - only this test's data
        await CertificateModel.deleteMany({ domain: testDomain._id });
        await UserModel.deleteMany({ domain: testDomain._id });
        await CourseModel.deleteMany({ domain: testDomain._id });
        await PageModel.deleteMany({ domain: testDomain._id });
        await MembershipModel.deleteMany({ domain: testDomain._id });
        await CommunityModel.deleteMany({ domain: testDomain._id });
        await CertificateTemplateModel.deleteMany({ domain: testDomain._id });
    });

    afterAll(async () => {
        // Clean up the test domain
        await Domain.deleteMany({ _id: testDomain._id });
    });

    it("should throw error when certificateId is 'demo' but courseId is not provided", async () => {
        await expect(getCertificate("demo", mockCtx)).rejects.toThrow(
            responses.certificate_demo_course_id_required,
        );
    });

    it("should generate demo certificate when courseId is provided", async () => {
        // Create a test course
        await CourseModel.create({
            courseId: "course-123",
            title: "Test Course",
            creatorId: "creator-123",
            pageId: "page-123",
            domain: testDomain._id,
            type: "course",
            privacy: "public",
            costType: "free",
            cost: 0,
            slug: "test-course",
        });

        const result = await getCertificate("demo", mockCtx, "course-123");

        expect(result).toEqual({
            certificateId: "demo",
            title: "Certificate of Completion",
            subtitle: "This certificate is awarded to",
            description: "for completing the course.",
            signatureImage: null,
            signatureName: "Test Domain",
            signatureDesignation: null,
            logo: mockDomain.settings.logo,
            productTitle: "Test Course",
            userName: "John Doe",
            createdAt: expect.any(Date),
            userImage: null,
            productPageId: "page-123",
        });
    });

    it("should generate certificate with complete data", async () => {
        // Create test data
        await UserModel.create({
            userId: "user-123",
            name: "John Doe",
            email: "john@example.com",
            avatar: {
                mediaId: "avatar-123",
                file: "avatar.jpg",
                originalFileName: "avatar.jpg",
                mimeType: "image/jpeg",
                size: 2048,
                access: "public",
            },
            domain: testDomain._id,
            unsubscribeToken: "unsubscribe-token-123",
        });

        await UserModel.create({
            userId: "creator-123",
            name: "Jane Smith",
            email: "jane@example.com",
            domain: testDomain._id,
            unsubscribeToken: "unsubscribe-token-creator",
        });

        await CourseModel.create({
            courseId: "course-123",
            title: "Advanced Course",
            creatorId: "creator-123",
            pageId: "page-123",
            domain: testDomain._id,
            type: "course",
            privacy: "public",
            costType: "free",
            cost: 0,
            slug: "advanced-course",
        });

        await CertificateTemplateModel.create({
            templateId: "template-123",
            title: "Custom Certificate Title",
            subtitle: "Custom subtitle",
            description: "Custom description",
            signatureImage: {
                mediaId: "signature-123",
                file: "signature.png",
                originalFileName: "signature.png",
                mimeType: "image/png",
                size: 1024,
                access: "public",
            },
            signatureName: "Jane Smith",
            signatureDesignation: "Course Instructor",
            logo: {
                mediaId: "template-logo-123",
                file: "template-logo.png",
                originalFileName: "template-logo.png",
                mimeType: "image/png",
                size: 1024,
                access: "public",
            },
            courseId: "course-123",
            domain: testDomain._id,
        });

        await CertificateModel.create({
            certificateId: "cert-123",
            userId: "user-123",
            courseId: "course-123",
            createdAt: new Date("2024-01-01"),
            domain: testDomain._id,
        });

        const result = await getCertificate("cert-123", mockCtx);

        expect(result.certificateId).toBe("cert-123");
        expect(result.title).toBe("Custom Certificate Title");
        expect(result.subtitle).toBe("Custom subtitle");
        expect(result.description).toBe("Custom description");
        expect(result.signatureImage).toBeDefined();
        expect(result.signatureImage.file).toBe("signature.png");
        expect(result.signatureName).toBe("Jane Smith");
        expect(result.signatureDesignation).toBe("Course Instructor");
        expect(result.logo).toBeDefined();
        expect(result.logo!.file).toBe("template-logo.png");
        expect(result.productTitle).toBe("Advanced Course");
        expect(result.userName).toBe("John Doe");
        expect(result.createdAt).toEqual(new Date("2024-01-01"));
        expect(result.userImage).toBeDefined();
        expect(result.userImage!.file).toBe("avatar.jpg");
        expect(result.productPageId).toBe("page-123");
    });

    it("should throw error when certificate is not found", async () => {
        await expect(
            getCertificate("nonexistent-cert", mockCtx),
        ).rejects.toThrow(responses.item_not_found);
    });

    it("should throw error when course is not found", async () => {
        // Create a certificate but no corresponding course
        await UserModel.create({
            userId: "user-123",
            name: "John Doe",
            email: "john@example.com",
            domain: testDomain._id,
            unsubscribeToken: "unsubscribe-token-user",
        });

        await CertificateModel.create({
            certificateId: "cert-123",
            userId: "user-123",
            courseId: "nonexistent-course",
            createdAt: new Date("2024-01-01"),
            domain: testDomain._id,
        });

        await expect(getCertificate("cert-123", mockCtx)).rejects.toThrow(
            responses.item_not_found,
        );
    });

    it("should use fallback values when template is missing", async () => {
        // Create test data without template
        await UserModel.create({
            userId: "user-123",
            name: "John Doe",
            email: "john@example.com",
            avatar: null,
            domain: testDomain._id,
            unsubscribeToken: "unsubscribe-token-user",
        });

        await UserModel.create({
            userId: "creator-123",
            name: "Jane Smith",
            email: "jane@example.com",
            domain: testDomain._id,
            unsubscribeToken: "unsubscribe-token-creator",
        });

        await CourseModel.create({
            courseId: "course-123",
            title: "Test Course",
            creatorId: "creator-123",
            pageId: "page-123",
            domain: testDomain._id,
            type: "course",
            privacy: "public",
            costType: "free",
            cost: 0,
            slug: "test-course-2",
        });

        await CertificateModel.create({
            certificateId: "cert-123",
            userId: "user-123",
            courseId: "course-123",
            createdAt: new Date("2024-01-01"),
            domain: testDomain._id,
        });

        const result = await getCertificate("cert-123", mockCtx);

        expect(result).toEqual({
            certificateId: "cert-123",
            title: "Certificate of Completion",
            subtitle: "This certificate is awarded to",
            description: "for completing the course.",
            signatureImage: null,
            signatureName: "Test Domain",
            signatureDesignation: null,
            logo: mockDomain.settings.logo,
            productTitle: "Test Course",
            userName: "John Doe",
            createdAt: new Date("2024-01-01"),
            userImage: null,
            productPageId: "page-123",
        });
    });

    it("should use fallback values when template has partial data", async () => {
        // Create test data with partial template
        await UserModel.create({
            userId: "user-123",
            name: "John Doe",
            email: "john@example.com",
            avatar: null,
            domain: testDomain._id,
            unsubscribeToken: "unsubscribe-token-user",
        });

        await UserModel.create({
            userId: "creator-123",
            name: "Jane Smith",
            email: "jane@example.com",
            domain: testDomain._id,
            unsubscribeToken: "unsubscribe-token-creator",
        });

        await CourseModel.create({
            courseId: "course-123",
            title: "Test Course",
            creatorId: "creator-123",
            pageId: "page-123",
            domain: testDomain._id,
            type: "course",
            privacy: "public",
            costType: "free",
            cost: 0,
            slug: "test-course-2",
        });

        await CertificateTemplateModel.create({
            templateId: "template-partial-123",
            title: "Custom Title",
            subtitle: "Custom subtitle",
            description: "Custom description",
            // Missing signatureImage, signatureDesignation, logo
            signatureName: "Custom Signature",
            courseId: "course-123",
            domain: testDomain._id,
        });

        await CertificateModel.create({
            certificateId: "cert-123",
            userId: "user-123",
            courseId: "course-123",
            createdAt: new Date("2024-01-01"),
            domain: testDomain._id,
        });

        const result = await getCertificate("cert-123", mockCtx);

        expect(result.certificateId).toBe("cert-123");
        expect(result.title).toBe("Custom Title");
        expect(result.subtitle).toBe("Custom subtitle");
        expect(result.description).toBe("Custom description");
        expect(result.signatureImage).toBe(null);
        expect(result.signatureName).toBe("Custom Signature");
        expect(result.signatureDesignation).toBe(null);
        expect(result.logo).toBeDefined();
        if (result.logo === null) {
            throw new Error("Expected logo to be defined");
        }
        expect(result.logo.file).toBe("logo.png");
        expect(result.productTitle).toBe("Test Course");
        expect(result.userName).toBe("John Doe");
        expect(result.createdAt).toEqual(new Date("2024-01-01"));
        expect(result.userImage).toBe(null);
        expect(result.productPageId).toBe("page-123");
    });

    it("should use user email as fallback when user name is missing", async () => {
        // Create test data with user having no name
        await UserModel.create({
            userId: "user-123",
            name: null,
            email: "john@example.com",
            avatar: null,
            domain: testDomain._id,
            unsubscribeToken: "unsubscribe-token-user",
        });

        await UserModel.create({
            userId: "creator-123",
            name: "Jane Smith",
            email: "jane@example.com",
            domain: testDomain._id,
            unsubscribeToken: "unsubscribe-token-creator",
        });

        await CourseModel.create({
            courseId: "course-123",
            title: "Test Course",
            creatorId: "creator-123",
            pageId: "page-123",
            domain: testDomain._id,
            type: "course",
            privacy: "public",
            costType: "free",
            cost: 0,
            slug: "test-course-2",
        });

        await CertificateModel.create({
            certificateId: "cert-123",
            userId: "user-123",
            courseId: "course-123",
            createdAt: new Date("2024-01-01"),
            domain: testDomain._id,
        });

        const result = await getCertificate("cert-123", mockCtx);

        expect(result.userName).toBe("john@example.com");
    });

    it("should prefer template signatureName over the school name", async () => {
        // Create test data with template missing signatureName
        await UserModel.create({
            userId: "user-123",
            name: "John Doe",
            email: "john@example.com",
            avatar: null,
            domain: testDomain._id,
            unsubscribeToken: "unsubscribe-token-user",
        });

        await UserModel.create({
            userId: "creator-123",
            name: "Jane Smith",
            email: "jane@example.com",
            domain: testDomain._id,
            unsubscribeToken: "unsubscribe-token-creator",
        });

        await CourseModel.create({
            courseId: "course-123",
            title: "Test Course",
            creatorId: "creator-123",
            pageId: "page-123",
            domain: testDomain._id,
            type: "course",
            privacy: "public",
            costType: "free",
            cost: 0,
            slug: "test-course-2",
        });

        await CertificateTemplateModel.create({
            templateId: "template-no-signature-123",
            title: "Custom Title",
            subtitle: "Custom subtitle",
            description: "Custom description",
            signatureName: "Template Signature", // Valid signatureName
            courseId: "course-123",
            domain: testDomain._id,
        });

        await CertificateModel.create({
            certificateId: "cert-123",
            userId: "user-123",
            courseId: "course-123",
            createdAt: new Date("2024-01-01"),
            domain: testDomain._id,
        });

        const result = await getCertificate("cert-123", mockCtx);

        expect(result.signatureName).toBe("Template Signature");
    });

    it("should use the school title, not the course creator, as signatureName fallback", async () => {
        await UserModel.create({
            userId: "user-123",
            name: "John Doe",
            email: "john@example.com",
            domain: testDomain._id,
            unsubscribeToken: "unsubscribe-token-user",
        });

        await UserModel.create({
            userId: "creator-123",
            name: "Jane Smith",
            email: "jane@example.com",
            domain: testDomain._id,
            unsubscribeToken: "unsubscribe-token-creator",
        });

        await CourseModel.create({
            courseId: "course-123",
            title: "Test Course",
            creatorId: "creator-123",
            pageId: "page-123",
            domain: testDomain._id,
            type: "course",
            privacy: "public",
            costType: "free",
            cost: 0,
            slug: "test-course-school-name",
        });

        await CertificateModel.create({
            certificateId: "cert-123",
            userId: "user-123",
            courseId: "course-123",
            domain: testDomain._id,
        });

        const ctxWithSchoolTitle = {
            ...mockCtx,
            subdomain: {
                _id: testDomain._id,
                name: testDomain.name,
                settings: { title: "Future Fizio Hub" },
            },
        };

        const result = await getCertificate("cert-123", ctxWithSchoolTitle);

        expect(result.signatureName).toBe("Future Fizio Hub");
    });

    it("should use domain logo as fallback when template logo is missing", async () => {
        // Create test data with template missing logo
        await UserModel.create({
            userId: "user-123",
            name: "John Doe",
            email: "john@example.com",
            avatar: null,
            domain: testDomain._id,
            unsubscribeToken: "unsubscribe-token-user",
        });

        await UserModel.create({
            userId: "creator-123",
            name: "Jane Smith",
            email: "jane@example.com",
            domain: testDomain._id,
            unsubscribeToken: "unsubscribe-token-creator",
        });

        await CourseModel.create({
            courseId: "course-123",
            title: "Test Course",
            creatorId: "creator-123",
            pageId: "page-123",
            domain: testDomain._id,
            type: "course",
            privacy: "public",
            costType: "free",
            cost: 0,
            slug: "test-course-2",
        });

        await CertificateTemplateModel.create({
            templateId: "template-no-logo-123",
            title: "Custom Title",
            subtitle: "Custom subtitle",
            description: "Custom description",
            signatureName: "Custom Signature",
            // Missing logo
            courseId: "course-123",
            domain: testDomain._id,
        });

        await CertificateModel.create({
            certificateId: "cert-123",
            userId: "user-123",
            courseId: "course-123",
            createdAt: new Date("2024-01-01"),
            domain: testDomain._id,
        });

        const result = await getCertificate("cert-123", mockCtx);

        expect(result.logo).toBe(mockDomain.settings.logo);
    });

    it("should use null as fallback when domain logo is missing", async () => {
        // Create a domain without logo settings
        const testDomainWithoutLogo = await Domain.create({
            name: "Test Domain Without Logo",
            email: "test@example.com",
            settings: {},
        });

        const mockCtxWithoutLogo = {
            subdomain: testDomainWithoutLogo as any,
            user: {
                userId: "test-user",
                name: "Test User",
                email: "test@example.com",
                permissions: [],
            } as any,
            address: "https://test.com",
        } as any;

        // Create test data
        await UserModel.create({
            userId: "user-123",
            name: "John Doe",
            email: "john@example.com",
            avatar: null,
            domain: testDomainWithoutLogo._id,
            unsubscribeToken: "unsubscribe-token-user",
        });

        await UserModel.create({
            userId: "creator-123",
            name: "Jane Smith",
            email: "jane@example.com",
            domain: testDomainWithoutLogo._id,
            unsubscribeToken: "unsubscribe-token-creator",
        });

        await CourseModel.create({
            courseId: "course-123",
            title: "Test Course",
            creatorId: "creator-123",
            pageId: "page-123",
            domain: testDomainWithoutLogo._id,
            type: "course",
            privacy: "public",
            costType: "free",
            cost: 0,
            slug: "test-course-no-logo",
        });

        await CertificateTemplateModel.create({
            templateId: "template-no-logo-domain-123",
            title: "Custom Title",
            subtitle: "Custom subtitle",
            description: "Custom description",
            signatureName: "Custom Signature",
            // Missing logo
            courseId: "course-123",
            domain: testDomainWithoutLogo._id,
        });

        await CertificateModel.create({
            certificateId: "cert-123",
            userId: "user-123",
            courseId: "course-123",
            createdAt: new Date("2024-01-01"),
            domain: testDomainWithoutLogo._id,
        });

        const result = await getCertificate("cert-123", mockCtxWithoutLogo);

        expect(result.logo).toBe(null);

        // Clean up the extra domain created in this test
        await Domain.deleteMany({ _id: testDomainWithoutLogo._id });
    });

    it("should handle missing creator gracefully", async () => {
        // Create test data with missing creator
        const uniqueId = Date.now();
        await UserModel.create({
            userId: "user-123",
            name: "John Doe",
            email: "john@example.com",
            avatar: null,
            domain: testDomain._id,
            unsubscribeToken: "unsubscribe-token-user",
        });

        await CourseModel.create({
            courseId: "course-123",
            title: "Test Course",
            creatorId: "nonexistent-creator",
            pageId: "page-123",
            domain: testDomain._id,
            type: "course",
            privacy: "public",
            costType: "free",
            cost: 0,
            slug: "test-course-edge-1",
        });

        await CertificateModel.create({
            certificateId: `cert-missing-creator-${uniqueId}`,
            userId: "user-123",
            courseId: "course-123",
            createdAt: new Date("2024-01-01"),
            domain: testDomain._id,
        });

        const result = await getCertificate(
            `cert-missing-creator-${uniqueId}`,
            mockCtx,
        );

        expect(result.signatureName).toBe("Test Domain");
    });

    it("should handle missing course pageId gracefully", async () => {
        // Create test data with course missing pageId
        const uniqueId = Date.now();
        await UserModel.create({
            userId: "user-123",
            name: "John Doe",
            email: "john@example.com",
            avatar: null,
            domain: testDomain._id,
            unsubscribeToken: "unsubscribe-token-user",
        });

        await UserModel.create({
            userId: "creator-123",
            name: "Jane Smith",
            email: "jane@example.com",
            domain: testDomain._id,
            unsubscribeToken: "unsubscribe-token-creator",
        });

        await CourseModel.create({
            courseId: "course-123",
            title: "Test Course",
            creatorId: "creator-123",
            pageId: null, // Missing pageId
            domain: testDomain._id,
            type: "course",
            privacy: "public",
            costType: "free",
            cost: 0,
            slug: "test-course-edge-2",
        });

        await CertificateModel.create({
            certificateId: `cert-missing-pageid-${uniqueId}`,
            userId: "user-123",
            courseId: "course-123",
            createdAt: new Date("2024-01-01"),
            domain: testDomain._id,
        });

        const result = await getCertificate(
            `cert-missing-pageid-${uniqueId}`,
            mockCtx,
        );

        expect(result.productPageId).toBe(null);
    });
});

describe("findMembership", () => {
    const fId = (suffix: string) => `fm-${Date.now()}-${suffix}`;
    let testDomain: any;
    let testUser: any;
    let testCourse: any;

    beforeAll(async () => {
        testDomain = await Domain.create({
            name: fId("domain"),
            email: `${fId("owner")}@example.com`,
        });

        testUser = await UserModel.create({
            userId: fId("user"),
            email: `${fId("user")}@example.com`,
            name: "Test User",
            domain: testDomain._id,
            active: true,
            permissions: [],
            purchases: [],
            unsubscribeToken: fId("unsubscribe"),
        });

        testCourse = await CourseModel.create({
            domain: testDomain._id,
            courseId: fId("course"),
            title: "Test Course",
            creatorId: testUser.userId,
            groups: [],
            lessons: [],
            type: Constants.CourseType.COURSE,
            privacy: "unlisted",
            costType: "free",
            cost: 0,
            slug: fId("course-slug"),
        });
    });

    afterAll(async () => {
        await MembershipModel.deleteMany({ domain: testDomain._id });
        await CourseModel.deleteMany({ domain: testDomain._id });
        await UserModel.deleteMany({ domain: testDomain._id });
        await Domain.deleteOne({ _id: testDomain._id });
    });

    it("returns the membership when it exists", async () => {
        await MembershipModel.create({
            domain: testDomain._id,
            membershipId: fId("membership"),
            sessionId: fId("session"),
            userId: testUser.userId,
            paymentPlanId: fId("plan"),
            entityId: testCourse.courseId,
            entityType: Constants.MembershipEntityType.COURSE,
            status: Constants.MembershipStatus.ACTIVE,
        });

        const result = await findMembership({
            domainId: testDomain._id,
            userId: testUser.userId,
            entityId: testCourse.courseId,
        });

        expect(result).not.toBeNull();
        expect(result!.userId).toBe(testUser.userId);
        expect(result!.entityId).toBe(testCourse.courseId);
        expect(result!.status).toBe(Constants.MembershipStatus.ACTIVE);
    });

    it("returns null when no membership exists", async () => {
        const result = await findMembership({
            domainId: testDomain._id,
            userId: "nonexistent-user",
            entityId: testCourse.courseId,
        });

        expect(result).toBeNull();
    });
});

describe("inviteCustomer", () => {
    const suitePrefix = `invite-${Date.now()}`;
    const id = (suffix: string) => `${suitePrefix}-${suffix}`;
    const email = (suffix: string) => `${suffix}-${suitePrefix}@example.com`;
    const addMailJobMock = addMailJob as jest.Mock;

    let testDomain: any;
    let adminUser: any;
    let publishedCourse: any;
    let ctx: any;
    const originalDomain = process.env.DOMAIN;
    const originalProtocol = process.env.PROTOCOL;
    const originalMultitenant = process.env.MULTITENANT;

    beforeAll(async () => {
        testDomain = await Domain.create({
            name: id("domain"),
            email: email("owner"),
            customDomain: "school.example.com",
        });

        adminUser = await UserModel.create({
            domain: testDomain._id,
            userId: id("admin"),
            email: email("admin"),
            name: "Admin",
            permissions: [
                UIConstants.permissions.manageUsers,
                UIConstants.permissions.manageAnyCourse,
            ],
            active: true,
            unsubscribeToken: id("unsub-admin"),
            purchases: [],
        });

        await PaymentPlanModel.create({
            domain: testDomain._id,
            planId: id("internal-plan"),
            userId: adminUser.userId,
            entityId: "internal",
            entityType: Constants.MembershipEntityType.COURSE,
            type: "free",
            name: constants.internalPaymentPlanName,
            internal: true,
            interval: "monthly",
            cost: 0,
            currencyISOCode: "USD",
        });

        publishedCourse = await CourseModel.create({
            domain: testDomain._id,
            courseId: id("course"),
            title: "Invite Course",
            creatorId: adminUser.userId,
            groups: [],
            lessons: [],
            type: Constants.CourseType.COURSE,
            privacy: "unlisted",
            costType: "free",
            cost: 0,
            slug: id("course-slug"),
            published: true,
        });

        ctx = {
            user: adminUser,
            subdomain: testDomain,
            address: "http://0.0.0.0:80",
        };
    });

    afterEach(() => {
        addMailJobMock.mockClear();
        process.env.DOMAIN = originalDomain;
        process.env.PROTOCOL = originalProtocol;
        process.env.MULTITENANT = originalMultitenant;
    });

    afterAll(async () => {
        await MembershipModel.deleteMany({ domain: testDomain._id });
        await PaymentPlanModel.deleteMany({ domain: testDomain._id });
        await CourseModel.deleteMany({ domain: testDomain._id });
        await UserModel.deleteMany({ domain: testDomain._id });
        await Domain.deleteOne({ _id: testDomain._id });
    });

    it("emails a login link to the deployed site, not the bind address", async () => {
        process.env.PROTOCOL = "https";

        await inviteCustomer(
            email("student"),
            [],
            publishedCourse.courseId,
            ctx,
        );

        expect(addMailJobMock).toHaveBeenCalledTimes(1);
        const mailPayload = addMailJobMock.mock.calls[0][0];
        expect(mailPayload.body).toContain("https://school.example.com/login");
        expect(mailPayload.body).not.toContain("0.0.0.0");
    });

    it("sends one bundle email when inviting to all published products", async () => {
        process.env.PROTOCOL = "https";

        await CourseModel.create({
            domain: testDomain._id,
            courseId: id("course-2"),
            title: "Second Invite Course",
            creatorId: adminUser.userId,
            groups: [],
            lessons: [],
            type: Constants.CourseType.COURSE,
            privacy: "unlisted",
            costType: "free",
            cost: 0,
            slug: id("course-2-slug"),
            published: true,
        });

        await CourseModel.create({
            domain: testDomain._id,
            courseId: id("course-unpublished"),
            title: "Unpublished Course",
            creatorId: adminUser.userId,
            groups: [],
            lessons: [],
            type: Constants.CourseType.COURSE,
            privacy: "unlisted",
            costType: "free",
            cost: 0,
            slug: id("course-unpublished-slug"),
            published: false,
        });

        const studentEmail = email("bundle-student");
        const result = await inviteCustomerToAllPublishedProducts(
            studentEmail,
            ["bundle"],
            ctx,
        );

        expect(result.products).toHaveLength(2);
        expect(
            result.products.map((product) => product.productId).sort(),
        ).toEqual([publishedCourse.courseId, id("course-2")].sort());
        expect(addMailJobMock).toHaveBeenCalledTimes(1);
        const mailPayload = addMailJobMock.mock.calls[0][0];
        expect(mailPayload.subject).toBe(
            responses.course_enroll_bundle_email_subject,
        );
        expect(mailPayload.body).toContain("Invite Course");
        expect(mailPayload.body).toContain("Second Invite Course");
        expect(mailPayload.body).not.toContain("Unpublished Course");
        expect(mailPayload.body).toContain("https://school.example.com/login");
        expect(mailPayload.to).toEqual([studentEmail]);
    });

    it("omits already-active products from the invite-all email", async () => {
        process.env.PROTOCOL = "https";

        await CourseModel.create({
            domain: testDomain._id,
            courseId: id("course-3"),
            title: "Third Invite Course",
            creatorId: adminUser.userId,
            groups: [],
            lessons: [],
            type: Constants.CourseType.COURSE,
            privacy: "unlisted",
            costType: "free",
            cost: 0,
            slug: id("course-3-slug"),
            published: true,
        });

        const studentEmail = email("partial-bundle");
        await inviteCustomer(studentEmail, [], publishedCourse.courseId, ctx);
        addMailJobMock.mockClear();

        await inviteCustomerToAllPublishedProducts(studentEmail, [], ctx);

        expect(addMailJobMock).toHaveBeenCalledTimes(1);
        const mailPayload = addMailJobMock.mock.calls[0][0];
        expect(mailPayload.body).toContain("Third Invite Course");
        expect(mailPayload.body).not.toContain(
            `<strong>${publishedCourse.title}</strong>`,
        );
    });

    it("does not email when the customer already has all published products", async () => {
        const studentEmail = email("already-active");
        await inviteCustomerToAllPublishedProducts(studentEmail, [], ctx);
        addMailJobMock.mockClear();

        await inviteCustomerToAllPublishedProducts(studentEmail, [], ctx);

        expect(addMailJobMock).not.toHaveBeenCalled();
    });
});

describe("createUser invite-only", () => {
    const suitePrefix = `invite-only-${Date.now()}`;
    const id = (suffix: string) => `${suitePrefix}-${suffix}`;
    const email = (suffix: string) => `${suffix}-${suitePrefix}@example.com`;

    let openDomain: any;
    let inviteOnlyDomain: any;

    beforeAll(async () => {
        openDomain = await Domain.create({
            name: id("open"),
            email: email("open-owner"),
            settings: { title: "Open school", inviteOnly: false },
        });
        inviteOnlyDomain = await Domain.create({
            name: id("closed"),
            email: email("closed-owner"),
            settings: { title: "Invite only school", inviteOnly: true },
        });
    });

    afterAll(async () => {
        await UserModel.deleteMany({
            domain: { $in: [openDomain._id, inviteOnlyDomain._id] },
        });
        await Domain.deleteMany({
            _id: { $in: [openDomain._id, inviteOnlyDomain._id] },
        });
    });

    it("blocks public createUser when invite-only is enabled", async () => {
        await expect(
            createUser({
                domain: inviteOnlyDomain,
                email: email("blocked"),
                lead: constants.leadNewsletter,
            }),
        ).rejects.toThrow(responses.signup_disabled);
    });

    it("allows createUser when invite-only is bypassed", async () => {
        const user = await createUser({
            domain: inviteOnlyDomain,
            email: email("api-user"),
            lead: constants.leadApi,
            bypassInviteOnly: true,
        });

        expect(user.email).toBe(email("api-user"));
    });

    it("allows createUser when invite-only is disabled", async () => {
        const user = await createUser({
            domain: openDomain,
            email: email("public-user"),
            lead: constants.leadWebsite,
        });

        expect(user.email).toBe(email("public-user"));
    });

    it("allows returning an existing user even when invite-only is enabled", async () => {
        const existing = await createUser({
            domain: inviteOnlyDomain,
            email: email("existing"),
            bypassInviteOnly: true,
        });

        const again = await createUser({
            domain: inviteOnlyDomain,
            email: email("existing"),
            lead: constants.leadNewsletter,
        });

        expect(again.userId).toBe(existing.userId);
    });
});

describe("getUserContent", () => {
    const suitePrefix = `get-user-content-${Date.now()}`;
    const id = (suffix: string) => `${suitePrefix}-${suffix}`;
    const email = (suffix: string) => `${id(suffix)}@example.com`;

    let testDomain: any;
    let learner: any;
    let lecturer: any;
    let moderator: any;
    let course: any;

    beforeAll(async () => {
        testDomain = await Domain.create({
            name: id("domain"),
            email: email("owner"),
        });

        lecturer = await UserModel.create({
            domain: testDomain._id,
            userId: id("lecturer"),
            email: email("lecturer"),
            name: "Nevena Miletić",
            permissions: [],
            active: true,
            unsubscribeToken: id("unsub-lecturer"),
            purchases: [],
        });
        moderator = await UserModel.create({
            domain: testDomain._id,
            userId: id("moderator"),
            email: email("moderator"),
            name: "Đorđe Zavišić",
            permissions: [],
            active: true,
            unsubscribeToken: id("unsub-moderator"),
            purchases: [],
        });
        learner = await UserModel.create({
            domain: testDomain._id,
            userId: id("learner"),
            email: email("learner"),
            name: "Learner",
            permissions: [],
            active: true,
            unsubscribeToken: id("unsub-learner"),
            purchases: [
                {
                    courseId: id("course"),
                    completedLessons: [],
                },
            ],
        });
        course = await CourseModel.create({
            domain: testDomain._id,
            courseId: id("course"),
            title: id("course-title"),
            creatorId: lecturer.userId,
            type: "course",
            privacy: "unlisted",
            costType: "free",
            cost: 0,
            slug: id("course-slug"),
            published: true,
            lecturerId: lecturer.userId,
            moderatorId: moderator.userId,
            lessons: [],
            groups: [],
        });
        await MembershipModel.create({
            domain: testDomain._id,
            membershipId: id("membership"),
            sessionId: id("session"),
            userId: learner.userId,
            paymentPlanId: id("plan"),
            entityId: course.courseId,
            entityType: Constants.MembershipEntityType.COURSE,
            status: Constants.MembershipStatus.ACTIVE,
        });
    });

    afterAll(async () => {
        await MembershipModel.deleteMany({ domain: testDomain._id });
        await CourseModel.deleteMany({ domain: testDomain._id });
        await UserModel.deleteMany({ domain: testDomain._id });
        await Domain.deleteOne({ _id: testDomain._id });
    });

    it("includes lecturer and moderator on enrolled courses", async () => {
        const content = await getUserContent({
            subdomain: testDomain,
            user: learner,
            address: "",
        } as any);

        const courseContent = content.find(
            (item: any) =>
                item.entityType === Constants.MembershipEntityType.COURSE &&
                item.entity.id === course.courseId,
        );

        expect(courseContent?.entity.lecturer).toMatchObject({
            userId: lecturer.userId,
            name: "Nevena Miletić",
        });
        expect(courseContent?.entity.moderator).toMatchObject({
            userId: moderator.userId,
            name: "Đorđe Zavišić",
        });
    });
});
