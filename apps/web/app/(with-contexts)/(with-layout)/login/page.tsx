import { auth } from "@/auth";
import { redirect } from "next/navigation";
import LoginForm from "./login-form";
import { headers } from "next/headers";
import { getAddressFromHeaders } from "@/app/actions";
import { FetchBuilder } from "@courselit/utils";
import { error } from "@/services/logger";
import type { RuntimeLoginProvider } from "@/lib/login-providers";
import { accountSharingLoginNotice } from "@/lib/account-sharing/login-notice";

export default async function LoginPage({
    searchParams,
}: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    const headersList = await headers();
    const session = await auth.api.getSession({
        headers: headersList,
        query: {
            disableCookieCache: true,
        },
    });
    const params = await searchParams;
    const redirectTo = getSafePostLoginPath(
        typeof params.redirect === "string" ? params.redirect : undefined,
    );
    const notice = accountSharingLoginNotice(
        typeof params.reason === "string" ? params.reason : undefined,
    );
    const email =
        typeof params.email === "string" ? params.email.trim() : undefined;
    const address = await getAddressFromHeaders(headers);

    // IP logout deletes the session, but the cookie cache can still look
    // signed in. Sending that visitor back to the lesson reloads the video
    // and the heartbeat logs them out again.
    if (session && !notice) {
        redirect(redirectTo || "/dashboard");
    }

    return (
        <LoginForm
            redirectTo={redirectTo}
            notice={notice}
            email={email}
            loginProviders={await getExternalLoginProviders(address)}
        />
    );
}

function getSafePostLoginPath(value: string | undefined) {
    if (!value || !value.startsWith("/") || value.startsWith("//")) {
        return undefined;
    }

    const path = value.split("?")[0] || "";
    if (path === "/" || path === "/login" || path.startsWith("/login/")) {
        return undefined;
    }

    return value;
}

export const getExternalLoginProviders = async (
    backend: string,
): Promise<RuntimeLoginProvider[]> => {
    const query = `
        query { 
            loginProviders: getExternalLoginProviders {
                key
                providerId
                label
                buttonText
                authType
            }
        }
        `;
    const fetch = new FetchBuilder()
        .setUrl(`${backend}/api/graph`)
        .setPayload({ query })
        .setIsGraphQLEndpoint(true)
        .build();

    try {
        const response = await fetch.exec();
        return response.loginProviders || [];
    } catch (e: any) {
        error(`Error in fetching login providers`, {
            stack: e.stack,
        });
        return [];
    }
};
