"use client";

import DashboardContent from "@components/admin/dashboard-content";
import { AddressContext, ProfileContext } from "@components/contexts";
import {
    BUTTON_CANCEL_TEXT,
    COMMUNITY_HEADER,
    COMMUNITY_MANAGE_AUTO_ACCEPT_DESCRIPTION,
    COMMUNITY_MANAGE_AUTO_ACCEPT_LABEL,
    COMMUNITY_MANAGE_CATEGORIES_DESCRIPTION,
    COMMUNITY_MANAGE_CATEGORIES_LABEL,
    COMMUNITY_MANAGE_CATEGORY_ADD,
    COMMUNITY_MANAGE_CATEGORY_ADDED_DESCRIPTION,
    COMMUNITY_MANAGE_CATEGORY_ADDED_TITLE,
    COMMUNITY_MANAGE_CATEGORY_DELETE_DESCRIPTION,
    COMMUNITY_MANAGE_CATEGORY_DELETE_MIGRATE,
    COMMUNITY_MANAGE_CATEGORY_DELETE_TITLE,
    COMMUNITY_MANAGE_CATEGORY_DELETED_DESCRIPTION,
    COMMUNITY_MANAGE_CATEGORY_DELETED_TITLE,
    COMMUNITY_MANAGE_CATEGORY_NONE,
    COMMUNITY_MANAGE_CATEGORY_PLACEHOLDER,
    COMMUNITY_MANAGE_CATEGORY_REMOVE,
    COMMUNITY_MANAGE_CATEGORY_SELECT,
    COMMUNITY_MANAGE_DEFAULT_ROLE_COMMENT,
    COMMUNITY_MANAGE_DEFAULT_ROLE_DESCRIPTION,
    COMMUNITY_MANAGE_DEFAULT_ROLE_LABEL,
    COMMUNITY_MANAGE_DEFAULT_ROLE_POST,
    COMMUNITY_MANAGE_DELETE_ACTION,
    COMMUNITY_MANAGE_DELETE_BUTTON,
    COMMUNITY_MANAGE_DELETE_CONFIRM_KEYWORD,
    COMMUNITY_MANAGE_DELETE_CONFIRM_LABEL,
    COMMUNITY_MANAGE_DELETE_CONFIRM_PLACEHOLDER,
    COMMUNITY_MANAGE_DELETE_DESCRIPTION,
    COMMUNITY_MANAGE_DELETE_LOADING,
    COMMUNITY_MANAGE_DELETE_TITLE,
    COMMUNITY_MANAGE_DELETED_SUCCESS,
    COMMUNITY_MANAGE_DESCRIPTION_LABEL,
    COMMUNITY_MANAGE_EDIT_PAGE,
    COMMUNITY_MANAGE_ENABLED_DESCRIPTION,
    COMMUNITY_MANAGE_ENABLED_LABEL,
    COMMUNITY_MANAGE_FEATURED_IMAGE_DESCRIPTION,
    COMMUNITY_MANAGE_FEATURED_IMAGE_LABEL,
    COMMUNITY_MANAGE_JOINING_REASON_LABEL,
    COMMUNITY_MANAGE_JOINING_REASON_PLACEHOLDER,
    COMMUNITY_MANAGE_NAME_LABEL,
    COMMUNITY_MANAGE_NAME_PLACEHOLDER,
    COMMUNITY_MANAGE_PRICING_DESCRIPTION,
    COMMUNITY_MANAGE_PRICING_LABEL,
    COMMUNITY_MANAGE_SAVE,
    COMMUNITY_MANAGE_SLUG_DESCRIPTION,
    COMMUNITY_MANAGE_SLUG_LABEL,
    COMMUNITY_MANAGE_SUBHEADER,
    COMMUNITY_MEMBERSHIP_LIST_HEADER,
    COMMUNITY_REPORTS_HEADER,
    COMMUNITY_SETTINGS,
    DANGER_ZONE_HEADER,
    MEDIA_SELECTOR_REMOVE_BTN_CAPTION,
    MEDIA_SELECTOR_UPLOAD_BTN_CAPTION,
    TOAST_DESCRIPTION_CHANGES_SAVED,
    TOAST_TITLE_ERROR,
    TOAST_TITLE_SUCCESS,
    TEXT_EDITOR_PLACEHOLDER,
} from "@ui-config/strings";
import { ChangeEvent, useContext, useEffect, useState, use } from "react";
import {
    PaymentPlan,
    Constants,
    PaymentPlanType,
    Profile,
    Media,
    UIConstants,
} from "@courselit/common-models";
import { checkPermission } from "@courselit/utils";
import {
    Badge,
    Form,
    FormField,
    Image,
    Link,
    MediaSelector,
    useToast,
} from "@courselit/components-library";
import { Separator } from "@components/ui/separator";
import { Label } from "@components/ui/label";
import { Switch } from "@components/ui/switch";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Edit, FlagTriangleRight, Loader2, Users, X } from "lucide-react";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import PaymentPlanList from "@components/admin/payments/payment-plan-list";
import { useCommunity } from "@/hooks/use-community";
import { Button } from "@components/ui/button";
import { Input } from "@/components/ui/input";
import { redirect, useRouter } from "next/navigation";
import { useMembership } from "@/hooks/use-membership";
import { useGraphQLFetch } from "@/hooks/use-graphql-fetch";
import { Editor, emptyDoc as TextEditorEmptyDoc } from "@courselit/text-editor";
const { PaymentPlanType: paymentPlanType, MembershipEntityType } = Constants;

export default function Page(props: {
    params: Promise<{
        id: string;
    }>;
}) {
    const params = use(props.params);
    const { id } = params;
    const breadcrumbs = [
        {
            label: COMMUNITY_HEADER,
            href: `/dashboard/community/${id}`,
        },
        { label: COMMUNITY_SETTINGS, href: "#" },
    ];
    const { profile } = useContext(ProfileContext);
    const address = useContext(AddressContext);

    const [name, setName] = useState("");
    const [slug, setSlug] = useState("");
    const [enabled, setEnabled] = useState(false);
    const [autoAcceptMembers, setAutoAcceptMembers] = useState(true);
    const [defaultMemberRole, setDefaultMemberRole] = useState("POST");
    const [banner, setBanner] = useState(TextEditorEmptyDoc);
    const [description, setDescription] = useState(TextEditorEmptyDoc);
    const [refresh, setRefresh] = useState(0);
    const [categories, setCategories] = useState<string[]>([]);
    const [joiningReasonText, setJoiningReasonText] = useState("");
    const [newCategory, setNewCategory] = useState("");
    const [deletingCategory, setDeletingCategory] = useState<string | null>(
        null,
    );
    const [migrationCategory, setMigrationCategory] = useState<string>("");
    const [pageId, setPageId] = useState("");
    const [paymentPlans, setPaymentPlans] = useState<PaymentPlan[]>([]);
    const [featuredImage, setFeaturedImage] = useState<Media | null>(null);
    const { toast } = useToast();
    const { community, error, loaded: communityLoaded } = useCommunity(id);
    const { membership, loaded: membershipLoaded } = useMembership(id);
    const [defaultPaymentPlan, setDefaultPaymentPlan] = useState("");
    const [deleteConfirmation, setDeleteConfirmation] = useState("");
    const [isDeleting, setIsDeleting] = useState(false);
    const router = useRouter();
    const fetch = useGraphQLFetch();

    useEffect(() => {
        if (communityLoaded && community) {
            setCommunity(community);
        }
    }, [community, communityLoaded]);

    useEffect(() => {
        if (
            communityLoaded &&
            membershipLoaded &&
            (community === null ||
                membership === null ||
                (membership &&
                    membership.role !== Constants.MembershipRole.MODERATE))
        ) {
            redirect(`/dashboard/community/${id}`);
        }
    }, [community, communityLoaded, membership, membershipLoaded]);

    const handleDeleteConfirm = async () => {
        setIsDeleting(true);
        const query = `
            mutation DeleteCommunity($id: String!) {
                community: deleteCommunity(id: $id) {
                    communityId
                }
            }
        `;

        const fetchRequest = fetch
            .setPayload({
                query,
                variables: {
                    id,
                },
            })
            .build();

        try {
            const response = await fetchRequest.exec();
            if (response.community) {
                toast({
                    title: TOAST_TITLE_SUCCESS,
                    description: COMMUNITY_MANAGE_DELETED_SUCCESS,
                });
                router.replace("/dashboard/communities");
            }
        } catch (error) {
            toast({
                title: TOAST_TITLE_ERROR,
                description: error.message,
                variant: "destructive",
            });
        } finally {
            setIsDeleting(false);
        }
    };

    const setCommunity = (community: any) => {
        setName(community.name);
        setSlug(community.slug || "");
        if (community.description) {
            setDescription(community.description);
        }
        setEnabled(community.enabled);
        if (community.banner) {
            setBanner(community.banner);
        }
        setCategories(community.categories);
        setAutoAcceptMembers(community.autoAcceptMembers);
        setDefaultMemberRole(community.defaultMemberRole || "POST");
        setJoiningReasonText(community.joiningReasonText || "");
        setPageId(community.pageId);
        setPaymentPlans(community.paymentPlans);
        setDefaultPaymentPlan(community.defaultPaymentPlan);
        setFeaturedImage(community.featuredImage);
        setRefresh(refresh + 1);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const query = `
            mutation UpdateCommunity(
                $id: String!
                $name: String
                $slug: String
                $description: String
                $enabled: Boolean
                $autoAcceptMembers: Boolean
                $defaultMemberRole: MembershipRoleType
                $joiningReasonText: String
            ) {
                community: updateCommunity(
                    id: $id
                    name: $name
                    slug: $slug
                    description: $description
                    enabled: $enabled
                    autoAcceptMembers: $autoAcceptMembers
                    defaultMemberRole: $defaultMemberRole
                    joiningReasonText: $joiningReasonText
                ) {
                    communityId
                    name
                    slug
                    description
                    enabled
                    banner
                    categories
                    autoAcceptMembers
                    defaultMemberRole
                    joiningReasonText
                    pageId
                    paymentPlans {
                        planId
                        name
                        type
                        entityId
                        entityType
                        oneTimeAmount
                        emiAmount
                        emiTotalInstallments
                        subscriptionMonthlyAmount
                        subscriptionYearlyAmount
                    }
                    defaultPaymentPlan
                    featuredImage {
                        mediaId
                        originalFileName
                        mimeType
                        size
                        access
                        file
                        thumbnail
                        caption
                    }
                }
            }
        `;
        const fetchRequest = fetch
            .setPayload({
                query,
                variables: {
                    id,
                    name,
                    slug: slug || undefined,
                    description: JSON.stringify(description),
                    enabled,
                    autoAcceptMembers,
                    defaultMemberRole,
                    joiningReasonText,
                },
            })
            .build();
        try {
            const response = await fetchRequest.exec();
            if (response.community) {
                setCommunity(response.community);
                toast({
                    title: TOAST_TITLE_SUCCESS,
                    description: TOAST_DESCRIPTION_CHANGES_SAVED,
                });
            } else {
                throw new Error(response.error);
            }
        } catch (error) {
            toast({
                title: TOAST_TITLE_ERROR,
                description: error.message,
                variant: "destructive",
            });
        }
    };

    const updateFeaturedImage = async (media?: Media) => {
        const query = `
            mutation UpdateCommunity(
                $id: String!
                $featuredImage: MediaInput 
            ) {
                community: updateCommunity(
                    id: $id
                    featuredImage: $featuredImage
                ) {
                    communityId
                    name
                    slug
                    description
                    enabled
                    banner
                    categories
                    autoAcceptMembers
                    defaultMemberRole
                    joiningReasonText
                    pageId
                    paymentPlans {
                        planId
                        name
                        type
                        entityId
                        entityType
                        oneTimeAmount
                        emiAmount
                        emiTotalInstallments
                        subscriptionMonthlyAmount
                        subscriptionYearlyAmount
                    }
                    defaultPaymentPlan
                    featuredImage {
                        mediaId
                        originalFileName
                        mimeType
                        size
                        access
                        file
                        thumbnail
                        caption
                    }
                }
            }
        `;
        try {
            const fetchRequest = fetch
                .setPayload({
                    query,
                    variables: {
                        id,
                        featuredImage: media || null,
                    },
                })
                .setIsGraphQLEndpoint(true)
                .build();
            const response = await fetchRequest.exec();
            if (response.community) {
                setCommunity(response.community);
                toast({
                    title: TOAST_TITLE_SUCCESS,
                    description: TOAST_DESCRIPTION_CHANGES_SAVED,
                });
            } else {
                throw new Error(response.error);
            }
        } catch (error) {
            toast({
                title: TOAST_TITLE_ERROR,
                description: error.message,
                variant: "destructive",
            });
        }
    };

    const handleAddCategory = async (e: React.FormEvent) => {
        e.preventDefault();
        if (newCategory.trim()) {
            const query = `
                mutation AddCategory($id: String!, $category: String!) {
                    addCategory(id: $id, category: $category) {
                        categories
                    }
                }
            `;
            try {
                const fetchRequest = fetch
                    .setPayload({
                        query,
                        variables: {
                            id,
                            category: newCategory.trim(),
                        },
                    })
                    .setIsGraphQLEndpoint(true)
                    .build();
                const response = await fetchRequest.exec();
                if (response.addCategory) {
                    setCategories(response.addCategory.categories);
                    setNewCategory("");
                    toast({
                        title: COMMUNITY_MANAGE_CATEGORY_ADDED_TITLE,
                        description:
                            COMMUNITY_MANAGE_CATEGORY_ADDED_DESCRIPTION,
                    });
                }
            } catch (error) {
                toast({
                    title: TOAST_TITLE_ERROR,
                    description: error.message,
                    variant: "destructive",
                });
            }
        }
    };

    const handleDeleteCategory = (category: string) => {
        setDeletingCategory(category);
        setMigrationCategory("");
    };

    const confirmDeleteCategory = async () => {
        if (deletingCategory) {
            const query = `
                mutation DeleteCategory($id: String!, $category: String!, $migrateToCategory: String) {
                    deleteCategory(id: $id, category: $category, migrateToCategory: $migrateToCategory) {
                        categories
                    }
                }
            `;
            try {
                const fetchRequest = fetch
                    .setPayload({
                        query,
                        variables: {
                            id,
                            category: deletingCategory,
                            migrateToCategory: migrationCategory || null,
                        },
                    })
                    .setIsGraphQLEndpoint(true)
                    .build();
                const response = await fetchRequest.exec();
                if (response.deleteCategory) {
                    setCategories(response.deleteCategory.categories);
                    toast({
                        title: COMMUNITY_MANAGE_CATEGORY_DELETED_TITLE,
                        description:
                            COMMUNITY_MANAGE_CATEGORY_DELETED_DESCRIPTION,
                    });
                    setDeletingCategory(null);
                    setMigrationCategory("");
                }
            } catch (error) {
                toast({
                    title: TOAST_TITLE_ERROR,
                    description: error.message,
                    variant: "destructive",
                });
            }
        }
    };

    const onPlanArchived = async (planId: string) => {
        const query = `
            mutation ArchivePlan($planId: String!) {
                plan: archivePlan(planId: $planId) {
                    planId
                    name
                    type
                    oneTimeAmount
                    emiAmount
                    emiTotalInstallments
                    subscriptionMonthlyAmount
                    subscriptionYearlyAmount
                }   
            }
        `;
        try {
            const fetchRequest = fetch
                .setPayload({
                    query,
                    variables: {
                        planId,
                    },
                })
                .setIsGraphQLEndpoint(true)
                .build();
            const response = await fetchRequest.exec();
            if (response.plan) {
                setPaymentPlans(
                    paymentPlans.filter((p) => p.planId !== planId),
                );
            }
        } catch (error: any) {
            toast({
                title: TOAST_TITLE_ERROR,
                description: error.message,
                variant: "destructive",
            });
        }
    };

    const onDefaultPlanChanged = async (planId: string) => {
        const query = `
            mutation ChangeDefaultPlan($planId: String!, $entityId: String!, $entityType: MembershipEntityType!) {
                plan: changeDefaultPlan(planId: $planId, entityId: $entityId, entityType: $entityType) {
                    planId
                }   
            }
        `;
        try {
            const fetchRequest = fetch
                .setPayload({
                    query,
                    variables: {
                        planId,
                        entityId: id,
                        entityType:
                            MembershipEntityType.COMMUNITY.toUpperCase(),
                    },
                })
                .setIsGraphQLEndpoint(true)
                .build();
            const response = await fetchRequest.exec();
            if (response.plan) {
                setDefaultPaymentPlan(response.plan.planId);
            }
        } catch (error: any) {
            toast({
                title: TOAST_TITLE_ERROR,
                description: error.message,
                variant: "destructive",
            });
        }
    };

    return (
        <DashboardContent breadcrumbs={breadcrumbs}>
            <Form onSubmit={handleSubmit} className="space-y-8">
                <div className="space-y-2">
                    <div className="flex flex-col lg:flex-row gap-4 lg:items-center justify-between mb-8">
                        <h1 className="text-4xl font-semibold ">
                            {COMMUNITY_SETTINGS}
                        </h1>
                        <div className="flex gap-2">
                            {profile &&
                                checkPermission(profile.permissions!, [
                                    UIConstants.permissions.manageSite,
                                ]) && (
                                    <Link
                                        href={`/dashboard/page/${pageId}?redirectTo=/dashboard/community/${id}/manage`}
                                    >
                                        <Button variant="outline" className="">
                                            <Edit className="w-4 h-4" />{" "}
                                            {COMMUNITY_MANAGE_EDIT_PAGE}
                                        </Button>
                                    </Link>
                                )}
                            <Link
                                href={`/dashboard/community/${id}/manage/memberships`}
                            >
                                <Button variant="outline" className="">
                                    <Users className="w-4 h-4" />{" "}
                                    {COMMUNITY_MEMBERSHIP_LIST_HEADER}
                                </Button>
                            </Link>
                            <Link
                                href={`/dashboard/community/${id}/manage/reports`}
                            >
                                <Button variant="outline" className="">
                                    <FlagTriangleRight className="w-4 h-4" />{" "}
                                    {COMMUNITY_REPORTS_HEADER}
                                </Button>
                            </Link>
                        </div>
                    </div>
                    <p className="text-muted-foreground">
                        {COMMUNITY_MANAGE_SUBHEADER}
                    </p>
                </div>
                <div className="space-y-6">
                    <FormField
                        value={name}
                        name="name"
                        label={COMMUNITY_MANAGE_NAME_LABEL}
                        onChange={(e: ChangeEvent<HTMLInputElement>) =>
                            setName(e.target.value)
                        }
                        placeholder={COMMUNITY_MANAGE_NAME_PLACEHOLDER}
                    />
                    <div className="space-y-2">
                        <Label htmlFor="slug" className="font-semibold">
                            {COMMUNITY_MANAGE_SLUG_LABEL}
                        </Label>
                        <Input
                            id="slug"
                            name="slug"
                            value={slug}
                            onChange={(e: ChangeEvent<HTMLInputElement>) =>
                                setSlug(e.target.value)
                            }
                            placeholder="moja-zajednica"
                        />
                        <p className="text-sm text-muted-foreground">
                            {COMMUNITY_MANAGE_SLUG_DESCRIPTION}
                        </p>
                    </div>
                    <div>
                        <h2 className="font-semibold">
                            {COMMUNITY_MANAGE_DESCRIPTION_LABEL}
                        </h2>
                        <Editor
                            initialContent={description}
                            onChange={(state: any) => setDescription(state)}
                            showToolbar={false}
                            url={address.backend}
                            refresh={refresh}
                            placeholder={TEXT_EDITOR_PLACEHOLDER}
                        />
                    </div>
                    <div className="flex items-center justify-between">
                        <div className="space-y-0.5">
                            <Label htmlFor="enabled" className="font-semibold">
                                {COMMUNITY_MANAGE_ENABLED_LABEL}
                            </Label>
                            <p className="text-sm text-muted-foreground">
                                {COMMUNITY_MANAGE_ENABLED_DESCRIPTION}
                            </p>
                        </div>
                        <Switch
                            id="enabled"
                            checked={enabled}
                            onCheckedChange={setEnabled}
                        />
                    </div>
                    <div className="flex items-center justify-between">
                        <div className="space-y-0.5">
                            <Label htmlFor="default" className="font-semibold">
                                {COMMUNITY_MANAGE_AUTO_ACCEPT_LABEL}
                            </Label>
                            <p className="text-sm text-muted-foreground">
                                {COMMUNITY_MANAGE_AUTO_ACCEPT_DESCRIPTION}
                            </p>
                        </div>
                        <Switch
                            id="autoAcceptMembers"
                            checked={autoAcceptMembers}
                            onCheckedChange={setAutoAcceptMembers}
                        />
                    </div>
                    <div className="flex items-center justify-between gap-4">
                        <div className="space-y-0.5">
                            <Label
                                htmlFor="defaultMemberRole"
                                className="font-semibold"
                            >
                                {COMMUNITY_MANAGE_DEFAULT_ROLE_LABEL}
                            </Label>
                            <p className="text-sm text-muted-foreground">
                                {COMMUNITY_MANAGE_DEFAULT_ROLE_DESCRIPTION}
                            </p>
                        </div>
                        <Select
                            value={defaultMemberRole}
                            onValueChange={setDefaultMemberRole}
                        >
                            <SelectTrigger
                                id="defaultMemberRole"
                                className="w-[260px]"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="COMMENT">
                                    {COMMUNITY_MANAGE_DEFAULT_ROLE_COMMENT}
                                </SelectItem>
                                <SelectItem value="POST">
                                    {COMMUNITY_MANAGE_DEFAULT_ROLE_POST}
                                </SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <FormField
                        value={joiningReasonText}
                        name="joiningReasonText"
                        label={COMMUNITY_MANAGE_JOINING_REASON_LABEL}
                        onChange={(e: ChangeEvent<HTMLInputElement>) =>
                            setJoiningReasonText(e.target.value)
                        }
                        placeholder={
                            COMMUNITY_MANAGE_JOINING_REASON_PLACEHOLDER
                        }
                    />
                </div>
                <Button type="submit">{COMMUNITY_MANAGE_SAVE}</Button>
            </Form>
            <Separator className="my-8" />
            <div className="space-y-4">
                <div className="space-y-2">
                    <Label className="text-base font-semibold">
                        {COMMUNITY_MANAGE_FEATURED_IMAGE_LABEL}
                    </Label>
                    <p className="text-sm text-muted-foreground mb-4">
                        {COMMUNITY_MANAGE_FEATURED_IMAGE_DESCRIPTION}
                    </p>
                    {featuredImage && (
                        <div className="w-32 rounded overflow-hidden border">
                            <Image
                                src={
                                    featuredImage?.thumbnail ||
                                    "/courselit-backdrop-square.webp"
                                }
                                alt={name}
                            />
                        </div>
                    )}
                    <MediaSelector
                        title=""
                        profile={profile as Profile}
                        address={address}
                        mediaId={featuredImage?.mediaId}
                        src={featuredImage?.thumbnail || ""}
                        srcTitle={featuredImage?.originalFileName || ""}
                        onSelection={(media?: Media) => {
                            if (media) {
                                updateFeaturedImage(media);
                            }
                        }}
                        onRemove={() => {
                            updateFeaturedImage();
                        }}
                        access="public"
                        strings={{
                            buttonCaption: MEDIA_SELECTOR_UPLOAD_BTN_CAPTION,
                            removeButtonCaption:
                                MEDIA_SELECTOR_REMOVE_BTN_CAPTION,
                        }}
                        type="community"
                        hidePreview={true}
                    />
                </div>
            </div>
            <Separator className="my-8" />
            <div className="space-y-4">
                <div className="space-y-2">
                    <Label className="text-base font-semibold">
                        {COMMUNITY_MANAGE_CATEGORIES_LABEL}
                    </Label>
                    <p className="text-sm text-muted-foreground">
                        {COMMUNITY_MANAGE_CATEGORIES_DESCRIPTION}
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {categories.map((category) => (
                        <Badge
                            key={category}
                            variant="secondary"
                            className="flex items-center gap-1"
                        >
                            {category}
                            <button
                                type="button"
                                onClick={() => handleDeleteCategory(category)}
                                className="ml-1 hover:bg-muted rounded-full"
                            >
                                <X className="h-3 w-3" />
                                <span className="sr-only">
                                    {COMMUNITY_MANAGE_CATEGORY_REMOVE}{" "}
                                    {category}
                                </span>
                            </button>
                        </Badge>
                    ))}
                </div>
                <Form onSubmit={handleAddCategory} className="flex gap-2">
                    <FormField
                        value={newCategory}
                        onChange={(e) => setNewCategory(e.target.value)}
                        placeholder={COMMUNITY_MANAGE_CATEGORY_PLACEHOLDER}
                        className="flex-1"
                    />
                    <Button type="submit" variant="secondary">
                        {COMMUNITY_MANAGE_CATEGORY_ADD}
                    </Button>
                </Form>
            </div>
            <Separator className="my-8" />
            <div className="space-y-4 flex flex-col md:flex-row md:items-start md:justify-between w-full">
                <div className="space-y-2">
                    <Label className="text-base font-semibold">
                        {COMMUNITY_MANAGE_PRICING_LABEL}
                    </Label>
                    <p className="text-sm text-muted-foreground">
                        {COMMUNITY_MANAGE_PRICING_DESCRIPTION}
                    </p>
                </div>
                <PaymentPlanList
                    paymentPlans={paymentPlans.map((plan) => ({
                        ...plan,
                        type: plan.type.toLowerCase() as PaymentPlanType,
                    }))}
                    onPlanArchived={onPlanArchived}
                    onDefaultPlanChanged={onDefaultPlanChanged}
                    defaultPaymentPlanId={defaultPaymentPlan}
                    entityId={id}
                    entityType={MembershipEntityType.COMMUNITY}
                />
            </div>
            <Separator className="my-8" />
            <div className="space-y-4">
                <h3 className="text-lg font-semibold text-destructive">
                    {DANGER_ZONE_HEADER}
                </h3>
                <AlertDialog
                    onOpenChange={(open) =>
                        !open &&
                        (setDeleteConfirmation(""), setIsDeleting(false))
                    }
                >
                    <AlertDialogTrigger asChild>
                        <Button variant="destructive">
                            {COMMUNITY_MANAGE_DELETE_BUTTON}
                        </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>
                                {COMMUNITY_MANAGE_DELETE_TITLE}
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                                {COMMUNITY_MANAGE_DELETE_DESCRIPTION}
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <div className="py-4">
                            <Label
                                htmlFor="delete-confirmation"
                                className="text-sm font-medium"
                            >
                                {COMMUNITY_MANAGE_DELETE_CONFIRM_LABEL}
                            </Label>
                            <Input
                                id="delete-confirmation"
                                type="text"
                                placeholder={
                                    COMMUNITY_MANAGE_DELETE_CONFIRM_PLACEHOLDER
                                }
                                value={deleteConfirmation}
                                onChange={(e) =>
                                    setDeleteConfirmation(e.target.value)
                                }
                                className="mt-2"
                            />
                        </div>
                        <AlertDialogFooter>
                            <AlertDialogCancel>
                                {BUTTON_CANCEL_TEXT}
                            </AlertDialogCancel>
                            <AlertDialogAction
                                onClick={handleDeleteConfirm}
                                disabled={
                                    deleteConfirmation !==
                                        COMMUNITY_MANAGE_DELETE_CONFIRM_KEYWORD ||
                                    isDeleting
                                }
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isDeleting ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        {COMMUNITY_MANAGE_DELETE_LOADING}
                                    </>
                                ) : (
                                    COMMUNITY_MANAGE_DELETE_ACTION
                                )}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </div>
            {/* <Form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <FormField
                    label={COMMUNITY_FIELD_NAME}
                    name="name"
                    value={name || ""}
                    onChange={setName}
                    required
                />
                <div>
                    <Button type="submit">{BUTTON_SAVE}</Button>
                </div>
            </Form> */}
            <Dialog
                open={!!deletingCategory}
                onOpenChange={() => setDeletingCategory(null)}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {COMMUNITY_MANAGE_CATEGORY_DELETE_TITLE}
                        </DialogTitle>
                        <DialogDescription>
                            {COMMUNITY_MANAGE_CATEGORY_DELETE_DESCRIPTION}{" "}
                            &quot;
                            {deletingCategory}&quot;
                        </DialogDescription>
                    </DialogHeader>
                    <Select
                        value={migrationCategory}
                        onValueChange={setMigrationCategory}
                    >
                        <SelectTrigger className="w-full">
                            <SelectValue
                                placeholder={COMMUNITY_MANAGE_CATEGORY_SELECT}
                            />
                        </SelectTrigger>
                        <SelectContent>
                            {categories
                                .filter((c) => c !== deletingCategory)
                                .map((category) => (
                                    <SelectItem key={category} value={category}>
                                        {category}
                                    </SelectItem>
                                ))}
                        </SelectContent>
                    </Select>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setDeletingCategory(null)}
                        >
                            {BUTTON_CANCEL_TEXT}
                        </Button>
                        <Button
                            className="!bg-red-500 text-white hover:!bg-red-600"
                            variant="destructive"
                            onClick={confirmDeleteCategory}
                        >
                            {`${COMMUNITY_MANAGE_CATEGORY_DELETE_MIGRATE} ${migrationCategory || COMMUNITY_MANAGE_CATEGORY_NONE}`}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </DashboardContent>
    );
}
