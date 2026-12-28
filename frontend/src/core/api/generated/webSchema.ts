/**
 * GENERATED FILE - do not hand-edit.
 * Regenerate with: npm run generate:api-types
 *
 * Source: backend/openapi/openapi.json
 * Generated: 2026-12-28T16:19:09.836Z
 */
export interface paths {
    "/api/v1/auth/login": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Login */
        post: operations["login_api_v1_auth_login_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/login/totp": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Login Totp */
        post: operations["login_totp_api_v1_auth_login_totp_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/login/passkey/options": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Passkey Options */
        post: operations["passkey_options_api_v1_auth_login_passkey_options_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/login/passkey": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Login Passkey */
        post: operations["login_passkey_api_v1_auth_login_passkey_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Logout */
        post: operations["logout_api_v1_auth_logout_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/me/export": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Export Own Data
         * @description Download my data: the profile, consents and trips of the signed-in
         *     user as one JSON file.
         */
        get: operations["export_own_data_api_v1_web_users_me_export_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/me/deletion-impact": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Own Deletion Impact
         * @description What deleting the own account would do, for the confirmation dialog.
         */
        get: operations["own_deletion_impact_api_v1_web_users_me_deletion_impact_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read Me */
        get: operations["read_me_api_v1_web_users_me_get"];
        put?: never;
        post?: never;
        /**
         * Delete Own Account
         * @description Deletes the own account terminally after re-authentication (password
         *     or passkey assertion) and the typed e-mail address, and ends the session.
         */
        delete: operations["delete_own_account_api_v1_web_users_me_delete"];
        options?: never;
        head?: never;
        /** Update Me */
        patch: operations["update_me_api_v1_web_users_me_patch"];
        trace?: never;
    };
    "/api/v1/web/users/{user_id}/deletion-impact": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Account Deletion Impact */
        get: operations["account_deletion_impact_api_v1_web_users__user_id__deletion_impact_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/{user_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read User */
        get: operations["read_user_api_v1_web_users__user_id__get"];
        put?: never;
        post?: never;
        /**
         * Delete User
         * @description Deletes the account terminally and without a trace.
         */
        delete: operations["delete_user_api_v1_web_users__user_id__delete"];
        options?: never;
        head?: never;
        /** Update User */
        patch: operations["update_user_api_v1_web_users__user_id__patch"];
        trace?: never;
    };
    "/api/v1/web/users/me/avatar": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Replace Avatar
         * @description Sets the avatar to the uploaded image, replacing and deleting the
         *     previous one. Images only; 413 when too large, 415 for other types.
         */
        put: operations["replace_avatar_api_v1_web_users_me_avatar_put"];
        post?: never;
        /**
         * Remove Avatar
         * @description Removes the avatar and deletes its file; the initials show again.
         */
        delete: operations["remove_avatar_api_v1_web_users_me_avatar_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/me/password": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Change Password */
        post: operations["change_password_api_v1_web_users_me_password_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/me/totp/enroll": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Enroll Totp */
        post: operations["enroll_totp_api_v1_web_users_me_totp_enroll_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/me/totp/confirm": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Confirm Totp */
        post: operations["confirm_totp_api_v1_web_users_me_totp_confirm_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/me/totp/disable": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Disable Totp */
        post: operations["disable_totp_api_v1_web_users_me_totp_disable_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/me/passkeys": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Passkeys */
        get: operations["list_passkeys_api_v1_web_users_me_passkeys_get"];
        put?: never;
        /** Register Passkey */
        post: operations["register_passkey_api_v1_web_users_me_passkeys_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/me/passkeys/options": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Passkey Registration Options */
        post: operations["passkey_registration_options_api_v1_web_users_me_passkeys_options_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/me/passkeys/{passkey_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Remove Passkey */
        delete: operations["remove_passkey_api_v1_web_users_me_passkeys__passkey_id__delete"];
        options?: never;
        head?: never;
        /** Rename Passkey */
        patch: operations["rename_passkey_api_v1_web_users_me_passkeys__passkey_id__patch"];
        trace?: never;
    };
    "/api/v1/web/users/me/sessions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Sessions */
        get: operations["list_sessions_api_v1_web_users_me_sessions_get"];
        put?: never;
        post?: never;
        /** Revoke Other Sessions */
        delete: operations["revoke_other_sessions_api_v1_web_users_me_sessions_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/me/sessions/current": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read Current Session */
        get: operations["read_current_session_api_v1_web_users_me_sessions_current_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/me/sessions/{session_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Revoke Session */
        delete: operations["revoke_session_api_v1_web_users_me_sessions__session_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/me/trusted-devices": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Trusted Devices */
        get: operations["list_trusted_devices_api_v1_web_users_me_trusted_devices_get"];
        put?: never;
        post?: never;
        /** Revoke All Trusted Devices */
        delete: operations["revoke_all_trusted_devices_api_v1_web_users_me_trusted_devices_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/me/trusted-devices/{device_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Revoke Trusted Device */
        delete: operations["revoke_trusted_device_api_v1_web_users_me_trusted_devices__device_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/me/personal-access-tokens": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Pats */
        get: operations["list_pats_api_v1_web_users_me_personal_access_tokens_get"];
        put?: never;
        /** Create Pat */
        post: operations["create_pat_api_v1_web_users_me_personal_access_tokens_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/me/personal-access-tokens/{token_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Revoke Pat */
        delete: operations["revoke_pat_api_v1_web_users_me_personal_access_tokens__token_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/me/security-events": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Own Security Events */
        get: operations["list_own_security_events_api_v1_web_users_me_security_events_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/me/agent-calls/tools": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List Own Agent Call Tools
         * @description The tool names in the user's own agent call log.
         */
        get: operations["list_own_agent_call_tools_api_v1_web_users_me_agent_calls_tools_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/me/agent-calls": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List Own Agent Calls
         * @description The tool calls the user's agents made with the user's tokens.
         */
        get: operations["list_own_agent_calls_api_v1_web_users_me_agent_calls_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/settings/features": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read Features */
        get: operations["read_features_api_v1_web_settings_features_get"];
        /** Save Features */
        put: operations["save_features_api_v1_web_settings_features_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/settings/privacy": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Read Privacy
         * @description Who sees new trips, for every signed-in user, since the form of a new
         *     trip starts with it.
         */
        get: operations["read_privacy_api_v1_web_settings_privacy_get"];
        /** Save Privacy */
        put: operations["save_privacy_api_v1_web_settings_privacy_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/settings/retention": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read Retention */
        get: operations["read_retention_api_v1_web_settings_retention_get"];
        /** Save Retention */
        put: operations["save_retention_api_v1_web_settings_retention_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/settings/backup-retention": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Read Backup Retention
         * @description How long the backups keep deleted data, for every signed-in user,
         *     since the deletion dialogs name it.
         */
        get: operations["read_backup_retention_api_v1_web_settings_backup_retention_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/settings/maintenance": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read Maintenance */
        get: operations["read_maintenance_api_v1_web_settings_maintenance_get"];
        /**
         * Save Maintenance
         * @description Stays writable while maintenance is on, so it can be switched off.
         */
        put: operations["save_maintenance_api_v1_web_settings_maintenance_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/settings/mail/alerts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Alerts */
        get: operations["list_alerts_api_v1_web_settings_mail_alerts_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/settings/mail/templates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Mail Templates */
        get: operations["list_mail_templates_api_v1_web_settings_mail_templates_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/settings/mail/templates/{kind}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Save Mail Templates
         * @description Saves the given languages; a blank body returns to the default.
         */
        put: operations["save_mail_templates_api_v1_web_settings_mail_templates__kind__put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/settings/mail/templates/{kind}/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Preview Mail Template
         * @description Renders a draft with the kind's sample values, exactly as it is sent.
         */
        post: operations["preview_mail_template_api_v1_web_settings_mail_templates__kind__preview_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/settings/mail/templates/{kind}/default": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Default Mail Template */
        get: operations["default_mail_template_api_v1_web_settings_mail_templates__kind__default_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/settings/mail/templates/{kind}/import": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Import Mail Template
         * @description Saves an HTML template file for one language; its <title> is the subject.
         */
        post: operations["import_mail_template_api_v1_web_settings_mail_templates__kind__import_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/settings/mail/templates/{kind}/export": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Export Mail Template */
        get: operations["export_mail_template_api_v1_web_settings_mail_templates__kind__export_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/admin/logs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Read Logs
         * @description The recent warnings and errors of the backend worker that answers,
         *     with secrets redacted.
         */
        get: operations["read_logs_api_v1_web_admin_logs_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/admin/legal/{kind}/versions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Legal Versions */
        get: operations["list_legal_versions_api_v1_web_admin_legal__kind__versions_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/admin/legal/{kind}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Publish Legal Page
         * @description Publishes the next version. A new privacy statement version asks
         *     every user to acknowledge it again.
         */
        post: operations["publish_legal_page_api_v1_web_admin_legal__kind__post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/admin/legal/privacy/draft": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Privacy Statement Draft
         * @description A draft written from this instance's configuration, to edit and
         *     publish.
         */
        get: operations["privacy_statement_draft_api_v1_web_admin_legal_privacy_draft_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/admin/legal/privacy/acknowledgements": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Privacy Acknowledgements
         * @description Which person acknowledged which privacy statement version: those on
         *     the current version, and those still asked with the version they
         *     acknowledged last.
         */
        get: operations["privacy_acknowledgements_api_v1_web_admin_legal_privacy_acknowledgements_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/me/privacy": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Own Privacy Status */
        get: operations["own_privacy_status_api_v1_web_users_me_privacy_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/me/privacy/acknowledge": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Acknowledge Privacy
         * @description 409 when the version is not the current one any more.
         */
        post: operations["acknowledge_privacy_api_v1_web_users_me_privacy_acknowledge_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/me/privacy/decline": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Decline Privacy
         * @description Declining signs the user out; they are asked again at the next login.
         */
        post: operations["decline_privacy_api_v1_web_users_me_privacy_decline_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/me/consents": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Own Consents */
        get: operations["own_consents_api_v1_web_users_me_consents_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/me/consents/{kind}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Grant Consent */
        put: operations["grant_consent_api_v1_web_users_me_consents__kind__put"];
        post?: never;
        /**
         * Withdraw Consent
         * @description Withdrawing ai_agents revokes the user's agent tokens.
         */
        delete: operations["withdraw_consent_api_v1_web_users_me_consents__kind__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/directory": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * User Directory
         * @description Names and avatars of the active accounts, for every signed-in user, so
         *     trips can show their members and pickers can show whom they offer.
         */
        get: operations["user_directory_api_v1_web_users_directory_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List Users
         * @description Every account by name, or one page of them with `limit` and `offset`.
         */
        get: operations["list_users_api_v1_web_users_get"];
        put?: never;
        /** Create User */
        post: operations["create_user_api_v1_web_users_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/{user_id}/reset-totp": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Reset User Totp */
        post: operations["reset_user_totp_api_v1_web_users__user_id__reset_totp_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/{user_id}/avatar": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Replace User Avatar
         * @description Sets the user's avatar to the uploaded image, replacing and deleting
         *     the previous one. Images only; 413 when too large, 415 for other types.
         */
        put: operations["replace_user_avatar_api_v1_web_users__user_id__avatar_put"];
        post?: never;
        /**
         * Remove User Avatar
         * @description Removes the user's avatar and deletes its file.
         */
        delete: operations["remove_user_avatar_api_v1_web_users__user_id__avatar_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/{user_id}/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Force Logout User */
        post: operations["force_logout_user_api_v1_web_users__user_id__logout_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/permissions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Permissions */
        get: operations["list_permissions_api_v1_web_permissions_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/groups/directory": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Group Directory
         * @description Every group by id and name, for any signed-in user, so trips can be
         *     shared with a group without the right to manage groups.
         */
        get: operations["group_directory_api_v1_web_groups_directory_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/groups": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Groups */
        get: operations["list_groups_api_v1_web_groups_get"];
        put?: never;
        /** Create Group */
        post: operations["create_group_api_v1_web_groups_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/groups/{group_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Delete Group */
        delete: operations["delete_group_api_v1_web_groups__group_id__delete"];
        options?: never;
        head?: never;
        /** Update Group */
        patch: operations["update_group_api_v1_web_groups__group_id__patch"];
        trace?: never;
    };
    "/api/v1/web/api-keys": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Api Keys */
        get: operations["list_api_keys_api_v1_web_api_keys_get"];
        put?: never;
        /** Create Api Key */
        post: operations["create_api_key_api_v1_web_api_keys_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/api-keys/{key_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Revoke Api Key */
        delete: operations["revoke_api_key_api_v1_web_api_keys__key_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/security-events": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Security Events */
        get: operations["list_security_events_api_v1_web_security_events_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/agent-calls": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List Agent Calls
         * @description Every agent tool call on the instance.
         */
        get: operations["list_agent_calls_api_v1_web_agent_calls_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/agent-calls/tools": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List Agent Call Tools
         * @description The tool names in the whole log, for the table's filter.
         */
        get: operations["list_agent_call_tools_api_v1_web_agent_calls_tools_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/settings/general": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read General */
        get: operations["read_general_api_v1_web_settings_general_get"];
        /** Save General */
        put: operations["save_general_api_v1_web_settings_general_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/settings/security": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read Security */
        get: operations["read_security_api_v1_web_settings_security_get"];
        /** Save Security */
        put: operations["save_security_api_v1_web_settings_security_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/settings/mail": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read Mail */
        get: operations["read_mail_api_v1_web_settings_mail_get"];
        /** Save Mail */
        put: operations["save_mail_api_v1_web_settings_mail_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/settings/mail/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Send Test Mail
         * @description Sends the test mail template, to `to` or the acting user's own address.
         */
        post: operations["send_test_mail_api_v1_web_settings_mail_test_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/settings/map-services": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read Map Services */
        get: operations["read_map_services_api_v1_web_settings_map_services_get"];
        /** Save Map Services */
        put: operations["save_map_services_api_v1_web_settings_map_services_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/settings/agents": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read Agents */
        get: operations["read_agents_api_v1_web_settings_agents_get"];
        /** Save Agents */
        put: operations["save_agents_api_v1_web_settings_agents_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/settings/notifications": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read Notifications */
        get: operations["read_notifications_api_v1_web_settings_notifications_get"];
        /** Save Notifications */
        put: operations["save_notifications_api_v1_web_settings_notifications_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/settings/banner": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read Banner */
        get: operations["read_banner_api_v1_web_settings_banner_get"];
        /** Save Banner */
        put: operations["save_banner_api_v1_web_settings_banner_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/admin/host": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read Host */
        get: operations["read_host_api_v1_web_admin_host_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/admin/storage": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read Storage */
        get: operations["read_storage_api_v1_web_admin_storage_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/admin/storage/stores": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read Stores */
        get: operations["read_stores_api_v1_web_admin_storage_stores_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/admin/storage/switch": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Switch Storage */
        post: operations["switch_storage_api_v1_web_admin_storage_switch_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/admin/storage/check": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Check Storage */
        post: operations["check_storage_api_v1_web_admin_storage_check_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/admin/backups": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read Backups */
        get: operations["read_backups_api_v1_web_admin_backups_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/admin/backups/config": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Update Backup Config */
        put: operations["update_backup_config_api_v1_web_admin_backups_config_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/admin/backups/runs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Start Backup Run */
        post: operations["start_backup_run_api_v1_web_admin_backups_runs_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/admin/backups/runs/{run_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read Backup Run */
        get: operations["read_backup_run_api_v1_web_admin_backups_runs__run_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/admin/backups/sources/{source_id}/accept-shrink": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Accept Source Shrink */
        post: operations["accept_source_shrink_api_v1_web_admin_backups_sources__source_id__accept_shrink_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/admin/backups/cloud/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Test Backup Cloud */
        post: operations["test_backup_cloud_api_v1_web_admin_backups_cloud_test_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/admin/webhooks/events": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Webhook Events */
        get: operations["list_webhook_events_api_v1_web_admin_webhooks_events_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/admin/webhooks": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Webhooks */
        get: operations["list_webhooks_api_v1_web_admin_webhooks_get"];
        put?: never;
        /** Create Webhook */
        post: operations["create_webhook_api_v1_web_admin_webhooks_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/admin/webhooks/{webhook_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read Webhook */
        get: operations["read_webhook_api_v1_web_admin_webhooks__webhook_id__get"];
        /** Update Webhook */
        put: operations["update_webhook_api_v1_web_admin_webhooks__webhook_id__put"];
        post?: never;
        /** Delete Webhook */
        delete: operations["delete_webhook_api_v1_web_admin_webhooks__webhook_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/admin/webhooks/{webhook_id}/rotate-secret": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Rotate Webhook Secret */
        post: operations["rotate_webhook_secret_api_v1_web_admin_webhooks__webhook_id__rotate_secret_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/admin/webhooks/{webhook_id}/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Test Webhook
         * @description Sends a `ping` now and answers its logged delivery.
         */
        post: operations["test_webhook_api_v1_web_admin_webhooks__webhook_id__test_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/admin/webhooks/{webhook_id}/deliveries": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Webhook Deliveries */
        get: operations["list_webhook_deliveries_api_v1_web_admin_webhooks__webhook_id__deliveries_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/admin/webhooks/{webhook_id}/deliveries/{delivery_id}/retry": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Retry Webhook Delivery */
        post: operations["retry_webhook_delivery_api_v1_web_admin_webhooks__webhook_id__deliveries__delivery_id__retry_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/admin/notices": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Notices */
        get: operations["list_notices_api_v1_web_admin_notices_get"];
        put?: never;
        /** Create Notice */
        post: operations["create_notice_api_v1_web_admin_notices_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/admin/notices/{notice_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Update Notice */
        put: operations["update_notice_api_v1_web_admin_notices__notice_id__put"];
        post?: never;
        /** Delete Notice */
        delete: operations["delete_notice_api_v1_web_admin_notices__notice_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/admin/notices/{notice_id}/acknowledgements": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Notice Acknowledgements */
        get: operations["notice_acknowledgements_api_v1_web_admin_notices__notice_id__acknowledgements_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/notices/pending": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Pending Notices
         * @description Active notices the user has not acknowledged, oldest first, in the
         *     requested locale (default: the user's own language).
         */
        get: operations["pending_notices_api_v1_web_notices_pending_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/notices/{notice_id}/acknowledge": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Acknowledge Notice */
        post: operations["acknowledge_notice_api_v1_web_notices__notice_id__acknowledge_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/files": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Upload File */
        post: operations["upload_file_api_v1_web_files_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/files/{file_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read File */
        get: operations["read_file_api_v1_web_files__file_id__get"];
        put?: never;
        post?: never;
        /** Delete File */
        delete: operations["delete_file_api_v1_web_files__file_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/files/{file_id}/content": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read File Content */
        get: operations["read_file_content_api_v1_web_files__file_id__content_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/resolve/{public_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Resolve Public Id */
        get: operations["resolve_public_id_api_v1_web_resolve__public_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/oauth/authorize/inspect": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Inspect Authorization */
        post: operations["inspect_authorization_api_v1_web_oauth_authorize_inspect_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/oauth/authorize/decision": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Decide Authorization */
        post: operations["decide_authorization_api_v1_web_oauth_authorize_decision_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/me/connected-apps": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Connected Apps */
        get: operations["list_connected_apps_api_v1_web_users_me_connected_apps_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/users/me/connected-apps/{app_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Revoke Connected App */
        delete: operations["revoke_connected_app_api_v1_web_users_me_connected_apps__app_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/maps/sources": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List Map Sources
         * @description The enabled map types in the order of the switcher.
         */
        get: operations["list_map_sources_api_v1_web_maps_sources_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/maps/admin/sources": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List All Map Sources */
        get: operations["list_all_map_sources_api_v1_web_maps_admin_sources_get"];
        put?: never;
        /** Create Map Source */
        post: operations["create_map_source_api_v1_web_maps_admin_sources_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/maps/admin/sources/order": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Order Map Sources
         * @description The first enabled base map is what everybody starts with.
         */
        put: operations["order_map_sources_api_v1_web_maps_admin_sources_order_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/maps/admin/sources/{source_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Update Map Source */
        put: operations["update_map_source_api_v1_web_maps_admin_sources__source_id__put"];
        post?: never;
        /** Delete Map Source */
        delete: operations["delete_map_source_api_v1_web_maps_admin_sources__source_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/maps/capabilities": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Map Capabilities */
        get: operations["map_capabilities_api_v1_web_maps_capabilities_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/maps/admin/usage": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Map Usage */
        get: operations["map_usage_api_v1_web_maps_admin_usage_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/maps/admin/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Test Map Services
         * @description Asks every configured service one small question, past the cache.
         */
        post: operations["test_map_services_api_v1_web_maps_admin_test_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/maps/search": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Search Places
         * @description Places by name or address; those near `lat` and `lon` come first.
         */
        get: operations["search_places_api_v1_web_maps_search_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/maps/reverse": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Reverse Geocode
         * @description What is at the point, null when nothing is known there.
         */
        get: operations["reverse_geocode_api_v1_web_maps_reverse_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/maps/route": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Compute Route
         * @description The road through the points, such as the round of one day. It is only
         *     answered, never stored in a trip.
         */
        post: operations["compute_route_api_v1_web_maps_route_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/maps/places": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Find Places
         * @description Places around a point, or along a leg of a trip the user is in.
         */
        get: operations["find_places_api_v1_web_maps_places_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List Trips
         * @description Every trip the user is a member of, archived ones included.
         */
        get: operations["list_trips_api_v1_web_trips_get"];
        put?: never;
        /** Create Trip */
        post: operations["create_trip_api_v1_web_trips_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/open": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List Open Trips
         * @description The trips of others that are open to everybody signed in, without
         *     archived ones.
         */
        get: operations["list_open_trips_api_v1_web_trips_open_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/invitations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Invitations */
        get: operations["list_invitations_api_v1_web_trips_invitations_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/bookings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * List Bookings
         * @description The bookings of all the user's trips, the earliest first.
         */
        get: operations["list_bookings_api_v1_web_trips_bookings_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Trip */
        get: operations["get_trip_api_v1_web_trips__trip_id__get"];
        /** Update Trip */
        put: operations["update_trip_api_v1_web_trips__trip_id__put"];
        post?: never;
        /** Delete Trip */
        delete: operations["delete_trip_api_v1_web_trips__trip_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/move": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Move Trip
         * @description Starts the trip on another day, with everything dated moving along.
         */
        post: operations["move_trip_api_v1_web_trips__trip_id__move_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/confirm": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Confirm Draft
         * @description Takes over a trip an AI agent drafted, with all its drafted items.
         */
        post: operations["confirm_draft_api_v1_web_trips__trip_id__confirm_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/drafts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * Discard Drafts
         * @description Removes every item an AI agent drafted and nobody accepted yet.
         */
        delete: operations["discard_drafts_api_v1_web_trips__trip_id__drafts_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/duplicate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Duplicate Trip
         * @description Copies the route, items and lists into a new trip of the user.
         */
        post: operations["duplicate_trip_api_v1_web_trips__trip_id__duplicate_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/events": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Trip Events
         * @description Server-sent events of one trip: `ready` once connected, then `change`
         *     with the new version whenever somebody changes it. A client refetches the
         *     trip on a version it does not have and after every reconnect.
         */
        get: operations["trip_events_api_v1_web_trips__trip_id__events_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/export.tri": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Export Archive
         * @description The trip with everything the caller sees of it, photos and documents
         *     included, to import it again here or on another instance.
         */
        get: operations["export_archive_api_v1_web_trips__trip_id__export_tri_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/export.json": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Export Trip
         * @description The whole plan with its bookings as a trip file, which `/import` turns
         *     into a trip again.
         */
        get: operations["export_trip_api_v1_web_trips__trip_id__export_json_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/import": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Import Trip
         * @description Makes a new trip of the caller from a `.tri` file, with its photos and
         *     documents, or from a trip file on its own.
         */
        post: operations["import_trip_api_v1_web_trips_import_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/export.gpx": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Export Gpx
         * @description The stops and located items as waypoints and the legs as a track.
         */
        get: operations["export_gpx_api_v1_web_trips__trip_id__export_gpx_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/export.ics": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Export Ics
         * @description The dated stops and items as calendar events.
         */
        get: operations["export_ics_api_v1_web_trips__trip_id__export_ics_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/import-gpx": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Import Gpx
         * @description Appends the points of a GPX file as stops.
         */
        post: operations["import_gpx_api_v1_web_trips__trip_id__import_gpx_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/stops": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Add Stop */
        post: operations["add_stop_api_v1_web_trips__trip_id__stops_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/stops/order": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Reorder Stops */
        put: operations["reorder_stops_api_v1_web_trips__trip_id__stops_order_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/stops/{stop_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Update Stop */
        put: operations["update_stop_api_v1_web_trips__trip_id__stops__stop_id__put"];
        post?: never;
        /**
         * Delete Stop
         * @description Items planned at the stop stay in the trip without a stop.
         */
        delete: operations["delete_stop_api_v1_web_trips__trip_id__stops__stop_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/legs/{leg_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Update Leg */
        put: operations["update_leg_api_v1_web_trips__trip_id__legs__leg_id__put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/route": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Route Legs
         * @description Routes the legs that are still straight lines.
         */
        post: operations["route_legs_api_v1_web_trips__trip_id__route_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/items": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Add Item */
        post: operations["add_item_api_v1_web_trips__trip_id__items_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/items/order": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Reorder Items
         * @description Orders the named items among themselves.
         */
        put: operations["reorder_items_api_v1_web_trips__trip_id__items_order_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/days/{day}/order": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Order Day
         * @description Orders everything planned on a day, starts and ends alike.
         */
        put: operations["order_day_api_v1_web_trips__trip_id__days__day__order_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/items/{item_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Update Item */
        put: operations["update_item_api_v1_web_trips__trip_id__items__item_id__put"];
        post?: never;
        /** Delete Item */
        delete: operations["delete_item_api_v1_web_trips__trip_id__items__item_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/items/{item_id}/confirm": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Confirm Item
         * @description Takes over one item an AI agent drafted, as it is.
         */
        post: operations["confirm_item_api_v1_web_trips__trip_id__items__item_id__confirm_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/lists": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Add List */
        post: operations["add_list_api_v1_web_trips__trip_id__lists_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/lists/{list_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Update List
         * @description Replaces the list. Entries with an id keep it, new ones have none.
         */
        put: operations["update_list_api_v1_web_trips__trip_id__lists__list_id__put"];
        post?: never;
        /** Delete List */
        delete: operations["delete_list_api_v1_web_trips__trip_id__lists__list_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/photos": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Add Photo */
        post: operations["add_photo_api_v1_web_trips__trip_id__photos_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/photos/{photo_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Update Photo */
        put: operations["update_photo_api_v1_web_trips__trip_id__photos__photo_id__put"];
        post?: never;
        /** Delete Photo */
        delete: operations["delete_photo_api_v1_web_trips__trip_id__photos__photo_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/members": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Add Member
         * @description Invites a person, who has to accept, or adds a group right away.
         */
        post: operations["add_member_api_v1_web_trips__trip_id__members_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/members/{member_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Change Role */
        put: operations["change_role_api_v1_web_trips__trip_id__members__member_id__put"];
        post?: never;
        /** Remove Member */
        delete: operations["remove_member_api_v1_web_trips__trip_id__members__member_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/accept": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Accept Invitation */
        post: operations["accept_invitation_api_v1_web_trips__trip_id__accept_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/decline": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Decline Invitation */
        post: operations["decline_invitation_api_v1_web_trips__trip_id__decline_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/leave": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Leave Trip */
        post: operations["leave_trip_api_v1_web_trips__trip_id__leave_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/shares": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Share Trip */
        post: operations["share_trip_api_v1_web_trips__trip_id__shares_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/web/trips/{trip_id}/shares/{share_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Revoke Share */
        delete: operations["revoke_share_api_v1_web_trips__trip_id__shares__share_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/public/info": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Public Info */
        get: operations["public_info_api_v1_public_info_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/public/manifest.webmanifest": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Public Manifest
         * @description The web app manifest, so the instance installs under its own name, in
         *     its default language and with its accent colour. index.html links it
         *     here, below /api, so it needs no route of its own in front of the app.
         *     Browsers fetch it without credentials, so it must stay public.
         */
        get: operations["public_manifest_api_v1_public_manifest_webmanifest_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/public/banner": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Public Banner
         * @description The active banner, or null. Public, since the login page shows it.
         */
        get: operations["public_banner_api_v1_public_banner_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/public/branding/login-background": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Public Login Background
         * @description The background photo of the sign-in screens, without a session, since
         *     nobody is signed in there. Only the file the general settings name is
         *     served here.
         */
        get: operations["public_login_background_api_v1_public_branding_login_background_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/public/legal/{kind}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Read Legal Page
         * @description The current imprint or privacy statement, without a session, since
         *     the login page links both.
         */
        get: operations["read_legal_page_api_v1_public_legal__kind__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/public/trips/{token}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Public Trip */
        get: operations["get_public_trip_api_v1_public_trips__token__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/public/trips/{token}/map-sources": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get Public Map Sources
         * @description Only a valid link opens them, since a map type may hold a key.
         */
        get: operations["get_public_map_sources_api_v1_public_trips__token__map_sources_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/pat/version": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Pat Version */
        get: operations["pat_version_api_v1_pat_version_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/pat/users/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Pat Me */
        get: operations["pat_me_api_v1_pat_users_me_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/key/whoami": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Key Whoami */
        get: operations["key_whoami_api_v1_key_whoami_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/health": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Health
         * @description Liveness: the process answers.
         */
        get: operations["health_health_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/ready": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Ready
         * @description Readiness: the database and Redis answer.
         */
        get: operations["ready_ready_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        /**
         * AccountDeletionImpact
         * @description What deleting an account touches, for the administrator's dialog. It
         *     counts only, since a trip is private to its members.
         */
        AccountDeletionImpact: {
            /** Trips Handed Over */
            trips_handed_over: number;
            /** Trips Deleted */
            trips_deleted: number;
            /** Backup Keep Days */
            backup_keep_days: number;
            /**
             * Backups Clear By
             * Format: date
             */
            backups_clear_by: string;
        };
        /** AcknowledgementOverviewResponse */
        AcknowledgementOverviewResponse: {
            /**
             * Notice Id
             * Format: uuid
             */
            notice_id: string;
            /** Acknowledged */
            acknowledged: components["schemas"]["AcknowledgementResponse"][];
            /** Pending */
            pending: components["schemas"]["UserSummaryResponse"][];
        };
        /** AcknowledgementResponse */
        AcknowledgementResponse: {
            user: components["schemas"]["UserSummaryResponse"];
            /**
             * Acknowledged At
             * Format: date-time
             */
            acknowledged_at: string;
        };
        /**
         * AgentCallOutcome
         * @enum {string}
         */
        AgentCallOutcome: "ok" | "error" | "refused";
        /** AgentCallResponse */
        AgentCallResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * Called At
             * Format: date-time
             */
            called_at: string;
            /** User Id */
            user_id: string | null;
            /** User Name */
            user_name: string | null;
            /** Token Kind */
            token_kind: string;
            /** Token Name */
            token_name: string;
            /** Tool */
            tool: string;
            /** Arguments */
            arguments: {
                [key: string]: unknown;
            };
            /** Outcome */
            outcome: string;
            /** Duration Ms */
            duration_ms: number;
            /** Error */
            error: string | null;
            /** Created Refs */
            created_refs: string[];
        };
        /** AgentSettingsSchema */
        AgentSettingsSchema: {
            /** Enabled */
            enabled: boolean;
            /** Calls Per Minute */
            calls_per_minute: number;
            /** Drafts Per Hour */
            drafts_per_hour: number;
            /** Token Max Lifetime Days */
            token_max_lifetime_days: number;
            /**
             * Oauth Enabled
             * @default true
             */
            oauth_enabled: boolean;
            /** Oauth Redirect Hosts */
            oauth_redirect_hosts?: string[];
        };
        /** AlertResponse */
        AlertResponse: {
            /** Kind */
            kind: string;
            /** Description */
            description: string;
        };
        /** ApiKeyCreatedResponse */
        ApiKeyCreatedResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Name */
            name: string;
            /** Token Prefix */
            token_prefix: string;
            /** Permissions */
            permissions: string[];
            /**
             * Created
             * Format: date-time
             */
            created: string;
            /** Expires At */
            expires_at: string | null;
            /** Last Used At */
            last_used_at: string | null;
            /** Token */
            token: string;
        };
        /** ApiKeyResponse */
        ApiKeyResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Name */
            name: string;
            /** Token Prefix */
            token_prefix: string;
            /** Permissions */
            permissions: string[];
            /**
             * Created
             * Format: date-time
             */
            created: string;
            /** Expires At */
            expires_at: string | null;
            /** Last Used At */
            last_used_at: string | null;
        };
        /** ArkStatusResponse */
        ArkStatusResponse: {
            /** Ark Version */
            ark_version: string | null;
            /** Configured */
            configured: boolean;
            /** Healthy */
            healthy: boolean;
            /** Problems */
            problems: components["schemas"]["ProblemResponse"][];
            running: components["schemas"]["RunResponse"] | null;
            last_run: components["schemas"]["RunResponse"] | null;
            /** Last Success */
            last_success: string | null;
            /** Last Restore Test Finished */
            last_restore_test_finished: string | null;
            /** Last Restore Test Ok */
            last_restore_test_ok: boolean | null;
            last_restore: components["schemas"]["LastRestoreResponse"] | null;
            paused: components["schemas"]["PauseResponse"];
            /** Sources Confirmed */
            sources_confirmed: string | null;
            /** Next Run */
            next_run: string | null;
            encryption: components["schemas"]["EncryptionResponse"];
            cloud: components["schemas"]["CloudResponse"];
        };
        /** AuthorizationDecisionRequest */
        AuthorizationDecisionRequest: {
            request: components["schemas"]["AuthorizationRequestSchema"];
            /** Approve */
            approve: boolean;
            /** Permissions */
            permissions?: string[];
        };
        /** AuthorizationDecisionResponse */
        AuthorizationDecisionResponse: {
            /** Redirect To */
            redirect_to: string;
        };
        /** AuthorizationPromptResponse */
        AuthorizationPromptResponse: {
            /** Client Name */
            client_name: string;
            /** Client Uri */
            client_uri: string | null;
            /** Redirect Host */
            redirect_host: string;
            /** Offered */
            offered: string[];
            /** Requested */
            requested: string[];
            /** Error Redirect */
            error_redirect: string | null;
        };
        /**
         * AuthorizationRequestSchema
         * @description The query of the authorization URL, which the consent page forwards
         *     as it received it.
         */
        AuthorizationRequestSchema: {
            /** Client Id */
            client_id: string;
            /** Redirect Uri */
            redirect_uri?: string | null;
            /** Response Type */
            response_type?: string | null;
            /** Code Challenge */
            code_challenge?: string | null;
            /** Code Challenge Method */
            code_challenge_method?: string | null;
            /** State */
            state?: string | null;
            /** Scope */
            scope?: string | null;
            /** Resource */
            resource?: string | null;
        };
        /**
         * BackupConfigSchema
         * @description Ark's settings; the ranges are Ark's own, checked here so the tab gets
         *     a field error.
         */
        BackupConfigSchema: {
            /** Hour Utc */
            hour_utc: number;
            /** Keep Days */
            keep_days: number;
            /** Keep Min */
            keep_min: number;
            /** Pre Migration Revisions */
            pre_migration_revisions: number;
            /** Restore Weekday */
            restore_weekday: number;
        };
        /** BackupResponse */
        BackupResponse: {
            /** Id */
            id: string;
            /** Trigger */
            trigger: string;
            /** Created */
            created: string | null;
            /** Revision */
            revision: string | null;
            /** Dump Bytes */
            dump_bytes: number | null;
            /** Encrypted */
            encrypted: boolean;
            /** Files */
            files: number | null;
            /** Restore Tested */
            restore_tested: boolean;
            /** Verified */
            verified: boolean;
            /** In Cloud */
            in_cloud: boolean;
        };
        /** BackupRetentionResponse */
        BackupRetentionResponse: {
            /** Keep Days */
            keep_days: number;
            /** Gone By */
            gone_by: string;
        };
        /** BackupRunRequest */
        BackupRunRequest: {
            trigger: components["schemas"]["RunTrigger"];
        };
        /**
         * BackupsResponse
         * @description Everything the backup part of the tab shows; only `enabled` while Ark is
         *     not set up.
         */
        BackupsResponse: {
            /** Enabled */
            enabled: boolean;
            status: components["schemas"]["ArkStatusResponse"] | null;
            config: components["schemas"]["BackupConfigSchema"] | null;
            sources: components["schemas"]["StoredSourcesResponse"] | null;
            /** Runs */
            runs: components["schemas"]["RunResponse"][];
            /** Backups */
            backups: components["schemas"]["BackupResponse"][];
        };
        /** BannerSettingsSchema */
        BannerSettingsSchema: {
            /** Enabled */
            enabled: boolean;
            severity: components["schemas"]["BannerSeverity"];
            /** Messages */
            messages: {
                [key: string]: string;
            };
            /** Starts At */
            starts_at?: string | null;
            /** Ends At */
            ends_at?: string | null;
            /**
             * Dismissible
             * @default true
             */
            dismissible: boolean;
        };
        /**
         * BannerSeverity
         * @enum {string}
         */
        BannerSeverity: "info" | "warning" | "critical";
        /** Body_import_gpx_api_v1_web_trips__trip_id__import_gpx_post */
        Body_import_gpx_api_v1_web_trips__trip_id__import_gpx_post: {
            /**
             * File
             * Format: binary
             */
            file: string;
        };
        /** Body_import_mail_template_api_v1_web_settings_mail_templates__kind__import_post */
        Body_import_mail_template_api_v1_web_settings_mail_templates__kind__import_post: {
            locale: components["schemas"]["Language"];
            /**
             * File
             * Format: binary
             */
            file: string;
        };
        /** Body_import_trip_api_v1_web_trips_import_post */
        Body_import_trip_api_v1_web_trips_import_post: {
            /**
             * File
             * Format: binary
             */
            file: string;
        };
        /** Body_replace_avatar_api_v1_web_users_me_avatar_put */
        Body_replace_avatar_api_v1_web_users_me_avatar_put: {
            /**
             * File
             * Format: binary
             */
            file: string;
        };
        /** Body_replace_user_avatar_api_v1_web_users__user_id__avatar_put */
        Body_replace_user_avatar_api_v1_web_users__user_id__avatar_put: {
            /**
             * File
             * Format: binary
             */
            file: string;
        };
        /** Body_upload_file_api_v1_web_files_post */
        Body_upload_file_api_v1_web_files_post: {
            /**
             * File
             * Format: binary
             */
            file: string;
        };
        /** BookingRequest */
        BookingRequest: {
            /** @default to_book */
            status: components["schemas"]["BookingStatus"];
            /**
             * Booked With
             * @default
             */
            booked_with: string;
            /**
             * Confirmation
             * @default
             */
            confirmation: string;
            /** Price */
            price?: number | string | null;
            /**
             * Currency
             * @default
             */
            currency: string;
            /** @default unpaid */
            paid: components["schemas"]["PaidState"];
            /** Cancel Until */
            cancel_until?: string | null;
            /**
             * Contact
             * @default
             */
            contact: string;
        };
        /** BookingResponse */
        BookingResponse: {
            status: components["schemas"]["BookingStatus"];
            /** Booked With */
            booked_with: string;
            /** Confirmation */
            confirmation: string;
            /** Price */
            price: string | null;
            /** Currency */
            currency: string;
            paid: components["schemas"]["PaidState"];
            /** Cancel Until */
            cancel_until: string | null;
            /** Contact */
            contact: string;
        };
        /**
         * BookingRow
         * @description One line of the bookings over all trips.
         */
        BookingRow: {
            /**
             * Trip Id
             * Format: uuid
             */
            trip_id: string;
            /** Trip Title */
            trip_title: string;
            /**
             * Item Id
             * Format: uuid
             */
            item_id: string;
            /** Title */
            title: string;
            kind: components["schemas"]["ItemKind"];
            /** Place Name */
            place_name: string;
            /** Start Date */
            start_date: string | null;
            /** End Date */
            end_date: string | null;
            booking: components["schemas"]["BookingResponse"];
        };
        /**
         * BookingStatus
         * @enum {string}
         */
        BookingStatus: "to_book" | "booked" | "cancelled";
        /** ChangePasswordRequest */
        ChangePasswordRequest: {
            /** Current Password */
            current_password: string;
            /** New Password */
            new_password: string;
        };
        /** CloudResponse */
        CloudResponse: {
            /** Enabled */
            enabled: boolean;
            /** Endpoint */
            endpoint: string | null;
            /** Bucket */
            bucket: string | null;
            /** Prefix */
            prefix: string | null;
            /** Lock Days */
            lock_days: number | null;
        };
        /** CloudTestResponse */
        CloudTestResponse: {
            /** Ok */
            ok: boolean;
            /** Code */
            code: string | null;
            /** Message */
            message: string | null;
        };
        /** ConnectedAppResponse */
        ConnectedAppResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Client Name */
            client_name: string;
            /** Client Uri */
            client_uri: string | null;
            /** Redirect Host */
            redirect_host: string;
            /** Permissions */
            permissions: string[];
            /**
             * Created
             * Format: date-time
             */
            created: string;
            /** Expires At */
            expires_at: string | null;
            /** Last Used At */
            last_used_at: string | null;
        };
        /** ConsentResponse */
        ConsentResponse: {
            /** Kind */
            kind: string;
            /** Granted */
            granted: boolean;
            /** Granted At */
            granted_at: string | null;
        };
        /**
         * CostResponse
         * @description The sums of one currency; nothing is converted.
         */
        CostResponse: {
            /** Currency */
            currency: string;
            /** Total */
            total: string;
            /** Booked */
            booked: string;
            /** Paid */
            paid: string;
        };
        /** CreateGroupRequest */
        CreateGroupRequest: {
            /** Name */
            name: string;
            /**
             * Description
             * @default
             */
            description: string;
            /** Permissions */
            permissions?: string[];
            /** Member Ids */
            member_ids?: string[];
        };
        /** CreateUserRequest */
        CreateUserRequest: {
            /** Full Name */
            full_name: string;
            /**
             * Email
             * Format: email
             */
            email: string;
            /** Password */
            password: string;
            /** Permissions */
            permissions?: string[];
            /** Group Ids */
            group_ids?: string[];
            language?: components["schemas"]["Language"] | null;
            /**
             * Is Active
             * @default true
             */
            is_active: boolean;
            /** Nickname */
            nickname?: string | null;
            /**
             * Show Nickname
             * @default false
             */
            show_nickname: boolean;
        };
        /** CurrentSessionResponse */
        CurrentSessionResponse: {
            /** Expires At */
            expires_at: string | null;
            /**
             * Server Time
             * Format: date-time
             */
            server_time: string;
        };
        /** CurrentUserResponse */
        CurrentUserResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Full Name */
            full_name: string;
            /** Nickname */
            nickname: string | null;
            /** Show Nickname */
            show_nickname: boolean;
            /** Display Name */
            display_name: string;
            /** Email */
            email: string;
            /** Is Active */
            is_active: boolean;
            /** Is Systemuser */
            is_systemuser: boolean;
            /** Permissions */
            permissions: string[];
            /** Effective Permissions */
            effective_permissions: string[];
            /** Group Ids */
            group_ids: string[];
            language: components["schemas"]["Language"];
            /** Totp Enabled */
            totp_enabled: boolean;
            /** Totp Mandatory */
            totp_mandatory: boolean;
            /**
             * Created
             * Format: date-time
             */
            created: string;
            /** Last Logged In */
            last_logged_in: string | null;
            /** Avatar Id */
            avatar_id?: string | null;
            theme_preset: components["schemas"]["ThemePreset"];
            theme_surface: components["schemas"]["ThemeSurface"];
            theme_primary: components["schemas"]["ThemePrimary"];
            /** Theme Dark Mode */
            theme_dark_mode: boolean;
            /** Map Source Id */
            map_source_id?: string | null;
            /**
             * Reminders By Mail
             * @default true
             */
            reminders_by_mail: boolean;
            /**
             * Privacy Acknowledgement Pending
             * @default false
             */
            privacy_acknowledgement_pending: boolean;
            /** Privacy Version */
            privacy_version?: number | null;
            /** Privacy Acknowledged Version */
            privacy_acknowledged_version?: number | null;
            /** Consent Ai Agents At */
            consent_ai_agents_at?: string | null;
        };
        /** DatabaseReadingResponse */
        DatabaseReadingResponse: {
            /** Dialect */
            dialect: string;
            /** Size Bytes */
            size_bytes: number | null;
            /** Largest Tables */
            largest_tables: components["schemas"]["TableSizeResponse"][];
        };
        /**
         * DateFormat
         * @enum {string}
         */
        DateFormat: "dd.mm.yyyy" | "dd/mm/yyyy" | "yyyy-mm-dd" | "mm/dd/yyyy";
        /** DayEntryRequest */
        DayEntryRequest: {
            /**
             * Item Id
             * Format: uuid
             */
            item_id: string;
            /**
             * End
             * @default false
             */
            end: boolean;
        };
        /** DayOrderRequest */
        DayOrderRequest: {
            /** Entries */
            entries: components["schemas"]["DayEntryRequest"][];
        };
        /**
         * DirectoryUserResponse
         * @description An entry of the people directory, with the avatar so pickers can show
         *     the face next to the name. Every signed-in user may read every avatar.
         */
        DirectoryUserResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Display Name */
            display_name: string;
            /** Avatar Id */
            avatar_id: string | null;
        };
        /**
         * DistanceUnit
         * @enum {string}
         */
        DistanceUnit: "km" | "mi";
        /** DocumentResponse */
        DocumentResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** File Name */
            file_name: string;
            /** Content Type */
            content_type: string;
            /** Size */
            size: number;
            /** Has Thumbnail */
            has_thumbnail: boolean;
        };
        /** DuplicateTripRequest */
        DuplicateTripRequest: {
            /**
             * Title
             * @default
             */
            title: string;
            /** Start Date */
            start_date?: string | null;
        };
        /** EncryptionResponse */
        EncryptionResponse: {
            /** Enabled */
            enabled: boolean;
            /** Recipient */
            recipient: string | null;
        };
        /** FeatureSettingsSchema */
        FeatureSettingsSchema: {
            /** Agents */
            agents: boolean;
            /** Webhooks */
            webhooks: boolean;
            /** Public Links */
            public_links: boolean;
        };
        /** FileKindCountResponse */
        FileKindCountResponse: {
            /** Kind */
            kind: string;
            /** Count */
            count: number;
            /** Bytes */
            bytes: number;
        };
        /** FileReadingResponse */
        FileReadingResponse: {
            /** Count */
            count: number;
            /** Original Bytes */
            original_bytes: number;
            /** Thumbnail Bytes */
            thumbnail_bytes: number;
            /** By Kind */
            by_kind: components["schemas"]["FileKindCountResponse"][];
        };
        /** FoundPlaceResponse */
        FoundPlaceResponse: {
            /** Name */
            name: string;
            /** Lat */
            lat: number;
            /** Lon */
            lon: number;
            /** Address */
            address: string;
            /** Country Code */
            country_code: string;
            /** Provider */
            provider: string;
            /** Provider Id */
            provider_id: string;
            /** Category */
            category: string;
            /** Website */
            website: string;
            /** Phone */
            phone: string;
        };
        /** GeneralSettingsSchema */
        GeneralSettingsSchema: {
            /** Instance Name */
            instance_name: string;
            default_language: components["schemas"]["Language"];
            /**
             * Accent Color
             * @default
             */
            accent_color: string;
            /** Login Background File Id */
            login_background_file_id?: string | null;
            /** @default metric */
            unit_system: components["schemas"]["UnitSystem"];
            /** @default dd.mm.yyyy */
            date_format: components["schemas"]["DateFormat"];
            /** @default 24h */
            time_format: components["schemas"]["TimeFormat"];
            /** @default monday */
            first_day_of_week: components["schemas"]["Weekday"];
        };
        /** GroupResponse */
        GroupResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Name */
            name: string;
            /** Description */
            description: string;
            /** Permissions */
            permissions: string[];
            /** Member Ids */
            member_ids: string[];
            /**
             * Created
             * Format: date-time
             */
            created: string;
        };
        /**
         * GroupSummaryResponse
         * @description What every signed-in user may see of a group: enough to share a
         *     trip with it.
         */
        GroupSummaryResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Name */
            name: string;
        };
        /** HTTPValidationError */
        HTTPValidationError: {
            /** Detail */
            detail?: components["schemas"]["ValidationError"][];
        };
        /** HandedOverTrip */
        HandedOverTrip: {
            /** Title */
            title: string;
            /** New Owner Name */
            new_owner_name: string;
        };
        /** HealthResponse */
        HealthResponse: {
            /** Status */
            status: string;
            /** Checks */
            checks?: {
                [key: string]: string;
            };
        };
        /**
         * HintKind
         * @enum {string}
         */
        HintKind: "arrival_too_early" | "arrival_gap" | "night_without_stay" | "night_without_base" | "beyond_end" | "stays_overlap" | "stay_beyond_place" | "stay_without_place" | "rental_ends_early" | "arrival_after_check_in" | "cancellation_passed" | "leg_too_long" | "ends_before_start";
        /**
         * HintResponse
         * @description Something in the plan does not add up. The web app words it.
         */
        HintResponse: {
            kind: components["schemas"]["HintKind"];
            /** Stop Id */
            stop_id: string | null;
            /** Leg Id */
            leg_id: string | null;
            /** Item Id */
            item_id: string | null;
            /** Day */
            day: string | null;
            /** Amount */
            amount: number | null;
        };
        /** HostStatusResponse */
        HostStatusResponse: {
            /** App Version */
            app_version: string;
            /**
             * Instance Id
             * Format: uuid
             */
            instance_id: string;
            /** Hostname */
            hostname: string;
            /** Platform */
            platform: string;
            /** Python Version */
            python_version: string;
            /**
             * Boot Time
             * Format: date-time
             */
            boot_time: string;
            /**
             * Process Start Time
             * Format: date-time
             */
            process_start_time: string;
            /** Cpu Count */
            cpu_count: number;
            /** Cpu Percent */
            cpu_percent: number;
            /** Load Average */
            load_average: number[] | null;
            /** Memory Total Bytes */
            memory_total_bytes: number;
            /** Memory Used Bytes */
            memory_used_bytes: number;
            /** Memory Percent */
            memory_percent: number;
            /** Disk Path */
            disk_path: string;
            /** Disk Total Bytes */
            disk_total_bytes: number;
            /** Disk Used Bytes */
            disk_used_bytes: number;
            /** Disk Percent */
            disk_percent: number;
            /** Services */
            services: components["schemas"]["ServiceReadingResponse"][];
        };
        /** InvitationResponse */
        InvitationResponse: {
            /**
             * Trip Id
             * Format: uuid
             */
            trip_id: string;
            /** Title */
            title: string;
            /** First Day */
            first_day: string | null;
            /** Last Day */
            last_day: string | null;
            role: components["schemas"]["TripRole"];
            /** Invited By */
            invited_by: string;
        };
        /**
         * ItemKind
         * @enum {string}
         */
        ItemKind: "stay" | "rental" | "activity" | "area" | "food" | "transport" | "note";
        /** ItemRequest */
        ItemRequest: {
            kind: components["schemas"]["ItemKind"];
            /** Title */
            title: string;
            /**
             * Subtype
             * @default
             */
            subtype: string;
            place?: components["schemas"]["PlaceRequest"] | null;
            end_place?: components["schemas"]["PlaceRequest"] | null;
            /** Start Date */
            start_date?: string | null;
            /** Start Time */
            start_time?: string | null;
            /** End Date */
            end_date?: string | null;
            /** End Time */
            end_time?: string | null;
            /**
             * Note
             * @default
             */
            note: string;
            /**
             * Url
             * @default
             */
            url: string;
            /** Details */
            details?: {
                [key: string]: unknown;
            };
            booking?: components["schemas"]["BookingRequest"] | null;
            /** Stop Id */
            stop_id?: string | null;
            /** Document Ids */
            document_ids?: string[];
        };
        /** ItemResponse */
        ItemResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            kind: components["schemas"]["ItemKind"];
            /** Title */
            title: string;
            /** Subtype */
            subtype: string;
            /** Stop Id */
            stop_id: string | null;
            place: components["schemas"]["PlaceResponse"] | null;
            end_place: components["schemas"]["PlaceResponse"] | null;
            /** Start Date */
            start_date: string | null;
            /** Start Time */
            start_time: string | null;
            /** End Date */
            end_date: string | null;
            /** End Time */
            end_time: string | null;
            /** Start Zone */
            start_zone: string;
            /** End Zone */
            end_zone: string;
            /** Day Position */
            day_position: number | null;
            /** End Day Position */
            end_day_position: number | null;
            /** Note */
            note: string;
            /** Url */
            url: string;
            /** Details */
            details: {
                [key: string]: unknown;
            };
            booking: components["schemas"]["BookingResponse"] | null;
            /** Documents */
            documents: components["schemas"]["DocumentResponse"][];
            /** Draft */
            draft: boolean;
        };
        /**
         * Language
         * @enum {string}
         */
        Language: "en-GB";
        /** LastRestoreResponse */
        LastRestoreResponse: {
            /** Backup */
            backup: string | null;
            /** State */
            state: string | null;
            /** Started */
            started: string | null;
            /** Finished */
            finished: string | null;
            /** Error Message */
            error_message: string | null;
        };
        /**
         * LegMode
         * @enum {string}
         */
        LegMode: "drive" | "ferry" | "train" | "flight" | "bike" | "walk";
        /** LegRequest */
        LegRequest: {
            mode: components["schemas"]["LegMode"];
            /** Distance M */
            distance_m?: number | null;
            /** Duration S */
            duration_s?: number | null;
            /**
             * Days
             * @default 0
             */
            days: number;
            /** Via */
            via?: components["schemas"]["PlaceRequest"][];
            /**
             * Note
             * @default
             */
            note: string;
        };
        /** LegResponse */
        LegResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * From Stop Id
             * Format: uuid
             */
            from_stop_id: string;
            /**
             * To Stop Id
             * Format: uuid
             */
            to_stop_id: string;
            mode: components["schemas"]["LegMode"];
            source: components["schemas"]["LegSource"];
            /** Distance M */
            distance_m: number | null;
            /** Duration S */
            duration_s: number | null;
            /** Days */
            days: number;
            /** Geometry */
            geometry: number[][];
            /** Via */
            via: components["schemas"]["PlaceResponse"][];
            /** Note */
            note: string;
        };
        /**
         * LegSource
         * @description Where a leg's distance and duration come from.
         * @enum {string}
         */
        LegSource: "straight" | "routed" | "typed";
        /** LegalDraftResponse */
        LegalDraftResponse: {
            /** Locale */
            locale: string;
            /** Body */
            body: string;
        };
        /**
         * LegalKind
         * @enum {string}
         */
        LegalKind: "imprint" | "privacy";
        /** LegalPageResponse */
        LegalPageResponse: {
            /** Kind */
            kind: string;
            /** Version */
            version: number;
            /** Locale */
            locale: string;
            /** Body */
            body: string;
            /**
             * Published At
             * Format: date-time
             */
            published_at: string;
        };
        /** LegalPublishRequest */
        LegalPublishRequest: {
            /** Texts */
            texts: {
                [key: string]: string;
            };
        };
        /** LegalVersionResponse */
        LegalVersionResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Kind */
            kind: string;
            /** Version */
            version: number;
            /** Texts */
            texts: {
                [key: string]: string;
            };
            /**
             * Published At
             * Format: date-time
             */
            published_at: string;
        };
        /** ListEntryRequest */
        ListEntryRequest: {
            /** Id */
            id?: string | null;
            /** Text */
            text: string;
            /**
             * Done
             * @default false
             */
            done: boolean;
        };
        /** ListEntryResponse */
        ListEntryResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Text */
            text: string;
            /** Done */
            done: boolean;
        };
        /**
         * ListKind
         * @enum {string}
         */
        ListKind: "packing" | "todo";
        /** ListRequest */
        ListRequest: {
            /** Title */
            title: string;
            /** @default todo */
            kind: components["schemas"]["ListKind"];
            /** Entries */
            entries?: components["schemas"]["ListEntryRequest"][];
        };
        /** ListResponse */
        ListResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Title */
            title: string;
            kind: components["schemas"]["ListKind"];
            /** Entries */
            entries: components["schemas"]["ListEntryResponse"][];
        };
        /** LogEntryResponse */
        LogEntryResponse: {
            /**
             * Time
             * Format: date-time
             */
            time: string;
            /** Level */
            level: string;
            /** Logger */
            logger: string;
            /** Message */
            message: string;
        };
        /**
         * LoginResponse
         * @description What the login step leads to. `session`: signed in, the cookie is
         *     set. `totp_required`: send the code with `partial_token`.
         *     `totp_setup_required`: enrol with `setup_token` as a bearer token.
         */
        LoginResponse: {
            /**
             * Status
             * @enum {string}
             */
            status: "session" | "totp_required" | "totp_setup_required";
            /** Partial Token */
            partial_token?: string | null;
            /** Setup Token */
            setup_token?: string | null;
            /**
             * Trusted Device Days
             * @default 0
             */
            trusted_device_days: number;
        };
        /** MailSettingsRequest */
        MailSettingsRequest: {
            /** Enabled */
            enabled: boolean;
            /** Host */
            host: string;
            /** Port */
            port: number;
            /**
             * Security
             * @enum {string}
             */
            security: "starttls" | "tls" | "none";
            /** Username */
            username: string;
            /** Password */
            password?: string | null;
            /** Sender */
            sender: string;
            /**
             * Sender Name
             * @default
             */
            sender_name: string;
            /**
             * Reply To
             * @default
             */
            reply_to: string;
            /**
             * Verify Certificate
             * @default true
             */
            verify_certificate: boolean;
            /**
             * Send Limit Per Hour
             * @default 60
             */
            send_limit_per_hour: number;
            /** Alert Recipients */
            alert_recipients?: string[];
        };
        /** MailSettingsResponse */
        MailSettingsResponse: {
            /** Enabled */
            enabled: boolean;
            /** Host */
            host: string;
            /** Port */
            port: number;
            /** Security */
            security: string;
            /** Username */
            username: string;
            /** Password Set */
            password_set: boolean;
            /** Sender */
            sender: string;
            /** Sender Name */
            sender_name: string;
            /** Reply To */
            reply_to: string;
            /** Verify Certificate */
            verify_certificate: boolean;
            /** Send Limit Per Hour */
            send_limit_per_hour: number;
            /** Alert Recipients */
            alert_recipients: string[];
        };
        /**
         * MailTemplateKind
         * @enum {string}
         */
        MailTemplateKind: "test_mail" | "operational_alert" | "user_created" | "trip_reminder";
        /** MailTemplateKindResponse */
        MailTemplateKindResponse: {
            /** Kind */
            kind: string;
            /** Variables */
            variables: string[];
            /** Sample Context */
            sample_context: {
                [key: string]: unknown;
            };
            /** Templates */
            templates: components["schemas"]["MailTemplateLocaleResponse"][];
        };
        /** MailTemplateLocaleResponse */
        MailTemplateLocaleResponse: {
            /** Locale */
            locale: string;
            /** Subject */
            subject: string;
            /** Body */
            body: string;
            /** Customized */
            customized: boolean;
        };
        /** MailTemplatePreviewResponse */
        MailTemplatePreviewResponse: {
            /** Subject */
            subject: string;
            /** Html */
            html: string;
        };
        /** MailTemplateTextSchema */
        MailTemplateTextSchema: {
            /**
             * Subject
             * @default
             */
            subject: string;
            /**
             * Body
             * @default
             */
            body: string;
        };
        /** MaintenanceRequest */
        MaintenanceRequest: {
            /** Enabled */
            enabled: boolean;
            /** Messages */
            messages?: {
                [key: string]: string;
            };
        };
        /** MaintenanceResponse */
        MaintenanceResponse: {
            /** Enabled */
            enabled: boolean;
            /** Messages */
            messages: {
                [key: string]: string;
            };
            /** Since */
            since: string | null;
        };
        /**
         * MapCapabilitiesResponse
         * @description Which services are set up; the web app hides what is not.
         */
        MapCapabilitiesResponse: {
            /** Search */
            search: boolean;
            /** Routes */
            routes: boolean;
            /** Places */
            places: boolean;
            /** Credit */
            credit: string;
        };
        /** MapServiceSettingsRequest */
        MapServiceSettingsRequest: {
            /**
             * Geocoder
             * @enum {string}
             */
            geocoder: "none" | "openrouteservice" | "photon";
            /**
             * Router
             * @enum {string}
             */
            router: "none" | "openrouteservice" | "valhalla";
            /**
             * Place Finder
             * @enum {string}
             */
            place_finder: "none" | "openrouteservice";
            /** Ors Api Key */
            ors_api_key?: string | null;
            /** Ors Base Url */
            ors_base_url: string;
            /**
             * Photon Base Url
             * @default
             */
            photon_base_url: string;
            /**
             * Valhalla Base Url
             * @default
             */
            valhalla_base_url: string;
            /** User Requests Per Hour */
            user_requests_per_hour: number;
            /** Requests Per Day */
            requests_per_day: number;
        };
        /** MapServiceSettingsResponse */
        MapServiceSettingsResponse: {
            /**
             * Geocoder
             * @enum {string}
             */
            geocoder: "none" | "openrouteservice" | "photon";
            /**
             * Router
             * @enum {string}
             */
            router: "none" | "openrouteservice" | "valhalla";
            /**
             * Place Finder
             * @enum {string}
             */
            place_finder: "none" | "openrouteservice";
            /** Ors Api Key Set */
            ors_api_key_set: boolean;
            /** Ors Base Url */
            ors_base_url: string;
            /** Photon Base Url */
            photon_base_url: string;
            /** Valhalla Base Url */
            valhalla_base_url: string;
            /** User Requests Per Hour */
            user_requests_per_hour: number;
            /** Requests Per Day */
            requests_per_day: number;
        };
        /**
         * MapServiceTestResponse
         * @description What each configured service answered to a small request: "ok", the
         *     message of its error, or null when it is not set up.
         */
        MapServiceTestResponse: {
            /** Search */
            search: string | null;
            /** Routes */
            routes: string | null;
            /** Places */
            places: string | null;
        };
        /**
         * MapSourceAdminResponse
         * @description The map type as it is edited, with `{key}` left in the addresses.
         */
        MapSourceAdminResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Name */
            name: string;
            kind: components["schemas"]["MapSourceKind"];
            role: components["schemas"]["MapSourceRole"];
            /** Url */
            url: string;
            /** Url Dark */
            url_dark: string;
            /** Attribution */
            attribution: string;
            /** Max Zoom */
            max_zoom: number;
            /** Tile Size */
            tile_size: number;
            /** Allows Offline */
            allows_offline: boolean;
            /** Api Key */
            api_key: string;
            /** Enabled */
            enabled: boolean;
        };
        /**
         * MapSourceKind
         * @enum {string}
         */
        MapSourceKind: "style" | "raster" | "wms" | "pmtiles";
        /** MapSourceOrderRequest */
        MapSourceOrderRequest: {
            /** Ids */
            ids: string[];
        };
        /** MapSourceRequest */
        MapSourceRequest: {
            /** Name */
            name: string;
            kind: components["schemas"]["MapSourceKind"];
            /** @default base */
            role: components["schemas"]["MapSourceRole"];
            /** Url */
            url: string;
            /**
             * Url Dark
             * @default
             */
            url_dark: string;
            /**
             * Attribution
             * @default
             */
            attribution: string;
            /**
             * Max Zoom
             * @default 19
             */
            max_zoom: number;
            /**
             * Tile Size
             * @default 256
             */
            tile_size: number;
            /**
             * Api Key
             * @default
             */
            api_key: string;
            /**
             * Allows Offline
             * @default false
             */
            allows_offline: boolean;
            /**
             * Enabled
             * @default true
             */
            enabled: boolean;
        };
        /**
         * MapSourceResponse
         * @description A map type as the browser draws it, with the key filled in.
         */
        MapSourceResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Name */
            name: string;
            kind: components["schemas"]["MapSourceKind"];
            role: components["schemas"]["MapSourceRole"];
            /** Url */
            url: string;
            /** Url Dark */
            url_dark: string;
            /** Attribution */
            attribution: string;
            /** Max Zoom */
            max_zoom: number;
            /** Tile Size */
            tile_size: number;
            /** Allows Offline */
            allows_offline: boolean;
        };
        /**
         * MapSourceRole
         * @enum {string}
         */
        MapSourceRole: "base" | "overlay";
        /**
         * MapUsageResponse
         * @description Requests that left the instance today (UTC).
         */
        MapUsageResponse: {
            /** Search */
            search: number;
            /** Routes */
            routes: number;
            /** Places */
            places: number;
        };
        /**
         * MemberRequest
         * @description Exactly one of the two ids.
         */
        MemberRequest: {
            /** User Id */
            user_id?: string | null;
            /** Group Id */
            group_id?: string | null;
            /** @default viewer */
            role: components["schemas"]["TripRole"];
        };
        /** MemberResponse */
        MemberResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** User Id */
            user_id: string | null;
            /** Group Id */
            group_id: string | null;
            /** Name */
            name: string;
            /** Avatar File Id */
            avatar_file_id: string | null;
            role: components["schemas"]["TripRole"];
            /** Accepted */
            accepted: boolean;
        };
        /** MemberRoleRequest */
        MemberRoleRequest: {
            role: components["schemas"]["TripRole"];
        };
        /** MoveDatesRequest */
        MoveDatesRequest: {
            /**
             * Start Date
             * Format: date
             */
            start_date: string;
        };
        /**
         * MoveFailureReason
         * @description Why a file stayed on its old store or failed the check. The log has
         *     the details.
         * @enum {string}
         */
        MoveFailureReason: "missing" | "read_failed" | "write_failed" | "verify_failed" | "hash_mismatch";
        /** MoveFailureResponse */
        MoveFailureResponse: {
            /** Item Id */
            item_id: string;
            /** Label */
            label: string;
            reason: components["schemas"]["MoveFailureReason"];
        };
        /**
         * MoveStatus
         * @enum {string}
         */
        MoveStatus: "running" | "finished" | "superseded";
        /** NewStopRequest */
        NewStopRequest: {
            place: components["schemas"]["PlaceRequest"];
            /**
             * Nights
             * @default 0
             */
            nights: number;
            /** Arrival Date */
            arrival_date?: string | null;
            /** Arrival Time */
            arrival_time?: string | null;
            /** Departure Time */
            departure_time?: string | null;
            /**
             * Note
             * @default
             */
            note: string;
            /** Position */
            position?: number | null;
        };
        /** NoticeAdminResponse */
        NoticeAdminResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Texts */
            texts: {
                [key: string]: components["schemas"]["NoticeTextResponse"];
            };
            /** Active */
            active: boolean;
            /**
             * Created
             * Format: date-time
             */
            created: string;
            /**
             * Changed
             * Format: date-time
             */
            changed: string;
            /** Acknowledged */
            acknowledged: number;
            /** Audience */
            audience: number;
        };
        /** NoticeRequest */
        NoticeRequest: {
            /** Texts */
            texts: {
                [key: string]: components["schemas"]["NoticeTextSchema"];
            };
            /**
             * Active
             * @default true
             */
            active: boolean;
        };
        /**
         * NoticeResponse
         * @description A pending notice for the signed-in user, in their language.
         */
        NoticeResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Locale */
            locale: string;
            /** Title */
            title: string;
            /** Body */
            body: string;
            /**
             * Created
             * Format: date-time
             */
            created: string;
        };
        /** NoticeTextResponse */
        NoticeTextResponse: {
            /** Title */
            title: string;
            /** Body */
            body: string;
        };
        /** NoticeTextSchema */
        NoticeTextSchema: {
            /**
             * Title
             * @default
             */
            title: string;
            /**
             * Body
             * @default
             */
            body: string;
        };
        /** NotificationSettingsSchema */
        NotificationSettingsSchema: {
            /** Webhooks Enabled */
            webhooks_enabled: boolean;
            /** Allow Private Webhook Targets */
            allow_private_webhook_targets: boolean;
        };
        /**
         * OpenItem
         * @description An item that still has to be booked or can soon no longer be
         *     cancelled for free.
         */
        OpenItem: {
            /**
             * Trip Id
             * Format: uuid
             */
            trip_id: string;
            /** Trip Title */
            trip_title: string;
            /**
             * Item Id
             * Format: uuid
             */
            item_id: string;
            /** Title */
            title: string;
            kind: components["schemas"]["ItemKind"];
            status: components["schemas"]["BookingStatus"];
            /** Start Date */
            start_date: string | null;
            /** Cancel Until */
            cancel_until: string | null;
        };
        /** OrderRequest */
        OrderRequest: {
            /** Ids */
            ids: string[];
        };
        /** Page[AgentCallResponse] */
        Page_AgentCallResponse_: {
            /** Items */
            items: components["schemas"]["AgentCallResponse"][];
            /** Total */
            total: number;
        };
        /** Page[SecurityEventResponse] */
        Page_SecurityEventResponse_: {
            /** Items */
            items: components["schemas"]["SecurityEventResponse"][];
            /** Total */
            total: number;
        };
        /** Page[WebhookDeliveryResponse] */
        Page_WebhookDeliveryResponse_: {
            /** Items */
            items: components["schemas"]["WebhookDeliveryResponse"][];
            /** Total */
            total: number;
        };
        /**
         * PaidState
         * @enum {string}
         */
        PaidState: "unpaid" | "deposit" | "paid";
        /**
         * PasskeyConfirmation
         * @description An assertion over a challenge from `POST /api/v1/auth/login/passkey/options`.
         */
        PasskeyConfirmation: {
            /** Challenge Token */
            challenge_token: string;
            /** Credential */
            credential: {
                [key: string]: unknown;
            };
        };
        /** PasskeyLoginRequest */
        PasskeyLoginRequest: {
            /** Challenge Token */
            challenge_token: string;
            /** Credential */
            credential: {
                [key: string]: unknown;
            };
        };
        /** PasskeyOptionsResponse */
        PasskeyOptionsResponse: {
            /** Options */
            options: {
                [key: string]: unknown;
            };
            /** Challenge Token */
            challenge_token: string;
        };
        /** PasskeyResponse */
        PasskeyResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Name */
            name: string;
            /**
             * Created
             * Format: date-time
             */
            created: string;
            /** Last Used At */
            last_used_at: string | null;
            /** Backed Up */
            backed_up: boolean;
        };
        /** PasswordConfirmationRequest */
        PasswordConfirmationRequest: {
            /** Password */
            password: string;
        };
        /** PasswordLoginRequest */
        PasswordLoginRequest: {
            /** Login */
            login: string;
            /** Password */
            password: string;
        };
        /** PatCreatedResponse */
        PatCreatedResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Name */
            name: string;
            /** Token Prefix */
            token_prefix: string;
            /** Permissions */
            permissions: string[];
            /**
             * Created
             * Format: date-time
             */
            created: string;
            /** Expires At */
            expires_at: string | null;
            /** Last Used At */
            last_used_at: string | null;
            /** Token */
            token: string;
        };
        /** PatResponse */
        PatResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Name */
            name: string;
            /** Token Prefix */
            token_prefix: string;
            /** Permissions */
            permissions: string[];
            /**
             * Created
             * Format: date-time
             */
            created: string;
            /** Expires At */
            expires_at: string | null;
            /** Last Used At */
            last_used_at: string | null;
        };
        /** PauseResponse */
        PauseResponse: {
            /** Paused */
            paused: boolean;
            /** Since */
            since: string | null;
            /** Until */
            until: string | null;
            /** Reason */
            reason: string | null;
            /** Run In Progress */
            run_in_progress: boolean;
        };
        /** PermissionResponse */
        PermissionResponse: {
            /** Name */
            name: string;
            /** Grantable To Tokens */
            grantable_to_tokens: boolean;
        };
        /** PhotoRequest */
        PhotoRequest: {
            /** Day */
            day?: string | null;
            /**
             * Caption
             * @default
             */
            caption: string;
            /**
             * File Id
             * Format: uuid
             */
            file_id: string;
        };
        /** PhotoResponse */
        PhotoResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * File Id
             * Format: uuid
             */
            file_id: string;
            /** Day */
            day: string | null;
            /** Caption */
            caption: string;
        };
        /** PhotoUpdateRequest */
        PhotoUpdateRequest: {
            /** Day */
            day?: string | null;
            /**
             * Caption
             * @default
             */
            caption: string;
        };
        /**
         * PlaceCategory
         * @description What the search for places near a stop can look for.
         * @enum {string}
         */
        PlaceCategory: "hotel" | "motel" | "hostel" | "guest_house" | "apartment" | "campsite" | "restaurant" | "cafe" | "groceries" | "fuel" | "charging" | "parking" | "car_rental" | "sight" | "viewpoint" | "museum" | "beach" | "atm";
        /** PlaceRequest */
        PlaceRequest: {
            /** Name */
            name: string;
            /** Lat */
            lat: number;
            /** Lon */
            lon: number;
            /**
             * Address
             * @default
             */
            address: string;
            /**
             * Country Code
             * @default
             */
            country_code: string;
            /**
             * Provider
             * @default
             */
            provider: string;
            /**
             * Provider Id
             * @default
             */
            provider_id: string;
            /**
             * Hidden
             * @default false
             */
            hidden: boolean;
        };
        /** PlaceResponse */
        PlaceResponse: {
            /** Name */
            name: string;
            /** Lat */
            lat: number;
            /** Lon */
            lon: number;
            /** Address */
            address: string;
            /** Country Code */
            country_code: string;
            /** Time Zone */
            time_zone: string;
            /** Provider */
            provider: string;
            /** Provider Id */
            provider_id: string;
            /** Hidden */
            hidden: boolean;
        };
        /** PointRequest */
        PointRequest: {
            /** Lat */
            lat: number;
            /** Lon */
            lon: number;
        };
        /** PrivacyAcknowledgeRequest */
        PrivacyAcknowledgeRequest: {
            /** Version */
            version: number;
        };
        /** PrivacyAcknowledgementEntry */
        PrivacyAcknowledgementEntry: {
            user: components["schemas"]["UserSummaryResponse"];
            /** Version */
            version: number | null;
            /** Acknowledged At */
            acknowledged_at: string | null;
        };
        /**
         * PrivacyAcknowledgementOverviewResponse
         * @description Who acknowledged the current privacy statement version and who is
         *     still asked, among the active people (service accounts are never asked).
         *     Before the first statement both lists are empty.
         */
        PrivacyAcknowledgementOverviewResponse: {
            /** Current Version */
            current_version: number | null;
            /** Acknowledged */
            acknowledged: components["schemas"]["PrivacyAcknowledgementEntry"][];
            /** Pending */
            pending: components["schemas"]["PrivacyAcknowledgementEntry"][];
        };
        /** PrivacySettingsSchema */
        PrivacySettingsSchema: {
            default_trip_visibility: components["schemas"]["TripVisibility"];
            /** Users May Change Visibility */
            users_may_change_visibility: boolean;
        };
        /** PrivacyStatusResponse */
        PrivacyStatusResponse: {
            /** Current Version */
            current_version: number | null;
            /** Acknowledged Version */
            acknowledged_version: number | null;
            /** Pending */
            pending: boolean;
        };
        /** ProblemResponse */
        ProblemResponse: {
            /** Code */
            code: string;
            /** Severity */
            severity: string;
            /** Message */
            message: string;
        };
        /** PublicBannerResponse */
        PublicBannerResponse: {
            severity: components["schemas"]["BannerSeverity"];
            /** Message */
            message: string;
            /** Locale */
            locale: string;
            /** Dismissible */
            dismissible: boolean;
            /** Ends At */
            ends_at: string | null;
            /** Key */
            key: string;
        };
        /**
         * PublicInfoResponse
         * @description What the login page needs before anybody signed in.
         */
        PublicInfoResponse: {
            /** Instance Name */
            instance_name: string;
            default_language: components["schemas"]["Language"];
            /** Version */
            version: string;
            /** Accent Color */
            accent_color: string;
            /** Login Background Key */
            login_background_key: string | null;
            unit_system: components["schemas"]["UnitSystem"];
            date_format: components["schemas"]["DateFormat"];
            time_format: components["schemas"]["TimeFormat"];
            first_day_of_week: components["schemas"]["Weekday"];
            maintenance: components["schemas"]["PublicMaintenanceResponse"];
            features: components["schemas"]["FeatureSettingsSchema"];
            /** Imprint Published */
            imprint_published: boolean;
            /** Privacy Statement Published */
            privacy_statement_published: boolean;
        };
        /** PublicItemResponse */
        PublicItemResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            kind: components["schemas"]["ItemKind"];
            /** Title */
            title: string;
            /** Subtype */
            subtype: string;
            /** Stop Id */
            stop_id: string | null;
            place: components["schemas"]["PlaceResponse"] | null;
            end_place: components["schemas"]["PlaceResponse"] | null;
            /** Start Date */
            start_date: string | null;
            /** Start Time */
            start_time: string | null;
            /** End Date */
            end_date: string | null;
            /** End Time */
            end_time: string | null;
            /** Start Zone */
            start_zone: string;
            /** End Zone */
            end_zone: string;
            /** Day Position */
            day_position: number | null;
            /** End Day Position */
            end_day_position: number | null;
            /** Url */
            url: string;
            booking_status: components["schemas"]["BookingStatus"] | null;
            /** Price */
            price: string | null;
            /** Currency */
            currency: string | null;
        };
        /** PublicMaintenanceResponse */
        PublicMaintenanceResponse: {
            /** Enabled */
            enabled: boolean;
            /** Message */
            message: string | null;
            /** Since */
            since: string | null;
        };
        /**
         * PublicTripResponse
         * @description What a public link shows. Members, notes about people, confirmation
         *     numbers, contacts and documents never leave the instance this way.
         */
        PublicTripResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Title */
            title: string;
            /** Description */
            description: string;
            /** Cover File Id */
            cover_file_id: string | null;
            /** Start Date */
            start_date: string | null;
            /** End Date */
            end_date: string | null;
            /** First Day */
            first_day: string | null;
            /** Last Day */
            last_day: string | null;
            /** Currency */
            currency: string;
            distance_unit: components["schemas"]["DistanceUnit"];
            status: components["schemas"]["TripStatus"];
            /** Stops */
            stops: components["schemas"]["StopResponse"][];
            /** Legs */
            legs: components["schemas"]["LegResponse"][];
            /** Items */
            items: components["schemas"]["PublicItemResponse"][];
            /** Costs */
            costs: components["schemas"]["CostResponse"][];
            /**
             * Credit
             * @default
             */
            credit: string;
        };
        /** RegisterPasskeyRequest */
        RegisterPasskeyRequest: {
            /** Challenge Token */
            challenge_token: string;
            /** Credential */
            credential: {
                [key: string]: unknown;
            };
            /**
             * Name
             * @default Passkey
             */
            name: string;
        };
        /** RenamePasskeyRequest */
        RenamePasskeyRequest: {
            /** Name */
            name: string;
        };
        /**
         * ResolvedPublicIdResponse
         * @description What a public id opens: the kind of page, the public id of its row
         *     (a stop's trip for a stop) and the frontend path.
         */
        ResolvedPublicIdResponse: {
            /** Kind */
            kind: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Route */
            route: string;
        };
        /** RetentionSettingsSchema */
        RetentionSettingsSchema: {
            /** Security Log Days */
            security_log_days: number;
            /** Agent Calls Days */
            agent_calls_days: number;
            /** Webhook Deliveries Days */
            webhook_deliveries_days: number;
        };
        /**
         * RouteProblem
         * @description Why a leg that should follow the road is still a straight line.
         * @enum {string}
         */
        RouteProblem: "limit" | "no_route" | "unavailable";
        /** RouteRequest */
        RouteRequest: {
            /** Points */
            points: components["schemas"]["PointRequest"][];
            /**
             * Mode
             * @default drive
             * @enum {string}
             */
            mode: "drive" | "bike" | "walk";
        };
        /** RouteResponse */
        RouteResponse: {
            /** Distance M */
            distance_m: number;
            /** Duration S */
            duration_s: number;
            /** Geometry */
            geometry: number[][];
        };
        /** RoutedTripResponse */
        RoutedTripResponse: {
            trip: components["schemas"]["TripResponse"];
            problem: components["schemas"]["RouteProblem"] | null;
        };
        /** RunIssueResponse */
        RunIssueResponse: {
            /** Code */
            code: string;
            /** Message */
            message: string;
            /** Source */
            source: string | null;
        };
        /**
         * RunKind
         * @enum {string}
         */
        RunKind: "move" | "check";
        /** RunProgressResponse */
        RunProgressResponse: {
            /** Source */
            source: string | null;
            /** Files Done */
            files_done: number | null;
            /** Files Total */
            files_total: number | null;
            /** Bytes Done */
            bytes_done: number | null;
            /** Bytes Total */
            bytes_total: number | null;
            /** Estimate */
            estimate: boolean;
        };
        /** RunResponse */
        RunResponse: {
            /** Id */
            id: string;
            /** Trigger */
            trigger: string;
            /** State */
            state: string;
            /** Phase */
            phase: string | null;
            /** Started */
            started: string | null;
            /** Finished */
            finished: string | null;
            /** Error Code */
            error_code: string | null;
            /** Error Message */
            error_message: string | null;
            /** Files Total */
            files_total: number | null;
            /** Files New */
            files_new: number | null;
            /** Dump Bytes */
            dump_bytes: number | null;
            /** Restore Test */
            restore_test: string | null;
            /** Cloud */
            cloud: string | null;
            /** Issues */
            issues: components["schemas"]["RunIssueResponse"][];
            progress: components["schemas"]["RunProgressResponse"] | null;
        };
        /**
         * RunTrigger
         * @description The runs an admin may start from the admin area.
         * @enum {string}
         */
        RunTrigger: "manual" | "restore-test" | "verify";
        /**
         * SecurityEventOutcome
         * @enum {string}
         */
        SecurityEventOutcome: "success" | "failure";
        /** SecurityEventResponse */
        SecurityEventResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * Created
             * Format: date-time
             */
            created: string;
            /** Event Type */
            event_type: string;
            /** Outcome */
            outcome: string;
            /** Actor Id */
            actor_id: string | null;
            /** Actor Name */
            actor_name: string | null;
            /** Target User Id */
            target_user_id: string | null;
            /** Target Name */
            target_name: string | null;
            /** Detail */
            detail: {
                [key: string]: unknown;
            };
            /** Client Ip */
            client_ip: string | null;
            /** User Agent */
            user_agent: string | null;
        };
        /**
         * SecurityEventType
         * @enum {string}
         */
        SecurityEventType: "login" | "login_throttled" | "logout" | "password_confirmation" | "session_revoked" | "user_created" | "user_changed" | "user_deleted" | "user_deactivated" | "user_reactivated" | "user_permissions_changed" | "user_groups_changed" | "user_forced_logout" | "group_created" | "group_changed" | "group_deleted" | "pat_created" | "pat_revoked" | "api_key_created" | "api_key_revoked" | "password_changed" | "totp_enabled" | "totp_disabled" | "totp_reset" | "trusted_device_revoked" | "passkey_added" | "passkey_removed" | "settings_changed" | "storage_switched" | "backup_settings_changed" | "oauth_client_registered" | "oauth_grant_approved" | "oauth_grant_denied" | "oauth_grant_revoked" | "oauth_token_reused";
        /** SecuritySettingsSchema */
        SecuritySettingsSchema: {
            /** Enforce Totp */
            enforce_totp: boolean;
            /** Min Password Length */
            min_password_length: number;
            /** Session Timeout Minutes */
            session_timeout_minutes: number;
            /** Session Max Lifetime Days */
            session_max_lifetime_days: number;
            /** Totp Trusted Device Days */
            totp_trusted_device_days: number;
            /** Max Login Attempts */
            max_login_attempts: number;
            /** Lockout Duration Minutes */
            lockout_duration_minutes: number;
            /** Enable Api Key Auth */
            enable_api_key_auth: boolean;
            /** Token Max Lifetime Days */
            token_max_lifetime_days: number;
        };
        /** SelfDeletionImpact */
        SelfDeletionImpact: {
            /** Trips Handed Over */
            trips_handed_over: components["schemas"]["HandedOverTrip"][];
            /** Trips Deleted */
            trips_deleted: string[];
            /** Refused Reason */
            refused_reason: ("system_user" | "last_admin") | null;
            /** Backup Keep Days */
            backup_keep_days: number;
            /**
             * Backups Clear By
             * Format: date
             */
            backups_clear_by: string;
        };
        /**
         * SelfDeletionRequest
         * @description Confirms the deletion with the own e-mail address and either the
         *     password or a passkey assertion.
         */
        SelfDeletionRequest: {
            /** Email */
            email: string;
            /** Password */
            password?: string | null;
            passkey?: components["schemas"]["PasskeyConfirmation"] | null;
        };
        /** ServiceReadingResponse */
        ServiceReadingResponse: {
            /** Name */
            name: string;
            /** Status */
            status: string;
            /** Latency Ms */
            latency_ms: number | null;
            /** Version */
            version: string | null;
            /** Detail */
            detail: string | null;
        };
        /** SessionResponse */
        SessionResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * Created
             * Format: date-time
             */
            created: string;
            /**
             * Last Seen At
             * Format: date-time
             */
            last_seen_at: string;
            /** User Agent */
            user_agent: string | null;
            /** Client Ip */
            client_ip: string | null;
            /** Current */
            current: boolean;
        };
        /** ShareRequest */
        ShareRequest: {
            /** Expires At */
            expires_at?: string | null;
            /**
             * Include Bookings
             * @default false
             */
            include_bookings: boolean;
            /**
             * Include Costs
             * @default false
             */
            include_costs: boolean;
        };
        /** ShareResponse */
        ShareResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Token */
            token: string;
            /**
             * Created
             * Format: date-time
             */
            created: string;
            /** Expires At */
            expires_at: string | null;
            /** Include Bookings */
            include_bookings: boolean;
            /** Include Costs */
            include_costs: boolean;
        };
        /** StopRequest */
        StopRequest: {
            place: components["schemas"]["PlaceRequest"];
            /**
             * Nights
             * @default 0
             */
            nights: number;
            /** Arrival Date */
            arrival_date?: string | null;
            /** Arrival Time */
            arrival_time?: string | null;
            /** Departure Time */
            departure_time?: string | null;
            /**
             * Note
             * @default
             */
            note: string;
        };
        /** StopResponse */
        StopResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            place: components["schemas"]["PlaceResponse"];
            /** Nights */
            nights: number;
            /** Arrival Date */
            arrival_date: string | null;
            /** Arrival Time */
            arrival_time: string | null;
            /** Departure Time */
            departure_time: string | null;
            /** Note */
            note: string;
            /** Arrives On */
            arrives_on: string | null;
            /** Departs On */
            departs_on: string | null;
        };
        /**
         * StorageConnectionResponse
         * @description The store settings from the environment, shown read-only; never the
         *     secret.
         */
        StorageConnectionResponse: {
            /** Local Dir */
            local_dir: string;
            /** Endpoint Url */
            endpoint_url: string | null;
            /** Bucket */
            bucket: string;
            /** Region */
            region: string;
            /** Access Key */
            access_key: string | null;
            /** Secret Configured */
            secret_configured: boolean;
        };
        /** StorageMoveResponse */
        StorageMoveResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            kind: components["schemas"]["RunKind"];
            target: components["schemas"]["StorageProvider"] | null;
            status: components["schemas"]["MoveStatus"];
            /**
             * Started At
             * Format: date-time
             */
            started_at: string;
            /** Finished At */
            finished_at: string | null;
            /** Total */
            total: number;
            /** Moved */
            moved: number;
            /** Remaining */
            remaining: number;
            /** Current */
            current: string | null;
            /** Failures */
            failures: components["schemas"]["MoveFailureResponse"][];
        };
        /**
         * StorageProvider
         * @description Where the bytes of a file live. `s3` is any S3 service, the bundled
         *     SeaweedFS by default.
         * @enum {string}
         */
        StorageProvider: "postgres" | "local" | "s3";
        /** StorageStatusResponse */
        StorageStatusResponse: {
            /** Provider */
            provider: string;
            /** Provider Reachable */
            provider_reachable: boolean;
            database: components["schemas"]["DatabaseReadingResponse"];
            files: components["schemas"]["FileReadingResponse"];
            /** Warnings */
            warnings: string[];
        };
        /** StorageSwitchRequest */
        StorageSwitchRequest: {
            provider: components["schemas"]["StorageProvider"];
        };
        /** StorageSwitchStatusResponse */
        StorageSwitchStatusResponse: {
            active: components["schemas"]["StorageProvider"];
            /** Stores */
            stores: components["schemas"]["StoreResponse"][];
            connection: components["schemas"]["StorageConnectionResponse"];
            move: components["schemas"]["StorageMoveResponse"] | null;
        };
        /** StoreResponse */
        StoreResponse: {
            provider: components["schemas"]["StorageProvider"];
            /** Files */
            files: number;
            /** Bytes */
            bytes: number;
            /** Configured */
            configured: boolean;
            /** Usable */
            usable: boolean;
        };
        /** StoredFileResponse */
        StoredFileResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** File Name */
            file_name: string;
            /** Content Type */
            content_type: string;
            /** Size */
            size: number;
            /** Width */
            width: number | null;
            /** Height */
            height: number | null;
            /** Has Thumbnail */
            has_thumbnail: boolean;
            /**
             * Created
             * Format: date-time
             */
            created: string;
        };
        /** StoredSourceResponse */
        StoredSourceResponse: {
            /** Id */
            id: string;
            /** Kind */
            kind: string;
            /** Reachable */
            reachable: boolean | null;
            /** Error */
            error: string | null;
            /** Checked */
            checked: string | null;
        };
        /** StoredSourcesResponse */
        StoredSourcesResponse: {
            /** Generation */
            generation: number;
            /** Received */
            received: string | null;
            /** Confirmed */
            confirmed: string | null;
            /** Accept Shrink */
            accept_shrink: string[];
            /** Sources */
            sources: components["schemas"]["StoredSourceResponse"][];
        };
        /** SummaryPoint */
        SummaryPoint: {
            /** Name */
            name: string;
            /** Lat */
            lat: number;
            /** Lon */
            lon: number;
        };
        /** TableSizeResponse */
        TableSizeResponse: {
            /** Name */
            name: string;
            /** Bytes */
            bytes: number;
        };
        /** TestMailRequest */
        TestMailRequest: {
            /** To */
            to?: string | null;
        };
        /**
         * ThemePreset
         * @enum {string}
         */
        ThemePreset: "Aura" | "Lara" | "Material" | "Nora";
        /**
         * ThemePrimary
         * @enum {string}
         */
        ThemePrimary: "road" | "soul" | "red" | "orange" | "emerald" | "green" | "lime" | "amber" | "yellow" | "teal" | "cyan" | "sky" | "blue" | "indigo" | "violet" | "purple" | "fuchsia" | "pink" | "rose";
        /**
         * ThemeSurface
         * @enum {string}
         */
        ThemeSurface: "neutral" | "slate" | "gray" | "zinc" | "stone" | "soho" | "viva" | "ocean";
        /**
         * TimeFormat
         * @enum {string}
         */
        TimeFormat: "24h" | "12h";
        /** TokenCreateRequest */
        TokenCreateRequest: {
            /** Name */
            name: string;
            /** Permissions */
            permissions?: string[];
            /** Expires At */
            expires_at?: string | null;
        };
        /** TotpConfirmRequest */
        TotpConfirmRequest: {
            /** Code */
            code: string;
        };
        /** TotpConfirmResponse */
        TotpConfirmResponse: {
            /** Session Started */
            session_started: boolean;
        };
        /** TotpEnrolRequest */
        TotpEnrolRequest: {
            /** Password */
            password?: string | null;
        };
        /** TotpEnrolmentResponse */
        TotpEnrolmentResponse: {
            /** Secret */
            secret: string;
            /** Provisioning Uri */
            provisioning_uri: string;
        };
        /** TotpLoginRequest */
        TotpLoginRequest: {
            /** Partial Token */
            partial_token: string;
            /** Code */
            code: string;
            /**
             * Trust Device
             * @default false
             */
            trust_device: boolean;
        };
        /** TripRequest */
        TripRequest: {
            /** Title */
            title: string;
            /**
             * Description
             * @default
             */
            description: string;
            /** Start Date */
            start_date?: string | null;
            /** End Date */
            end_date?: string | null;
            /** Currency */
            currency: string;
            /** @default km */
            distance_unit: components["schemas"]["DistanceUnit"];
            /** Daily Drive Limit Minutes */
            daily_drive_limit_minutes?: number | null;
            /** @default idea */
            status: components["schemas"]["TripStatus"];
            /**
             * Archived
             * @default false
             */
            archived: boolean;
            visibility?: components["schemas"]["TripVisibility"] | null;
            /** Cover File Id */
            cover_file_id?: string | null;
        };
        /** TripResponse */
        TripResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Title */
            title: string;
            /** Description */
            description: string;
            /** Cover File Id */
            cover_file_id: string | null;
            /** Start Date */
            start_date: string | null;
            /** End Date */
            end_date: string | null;
            /** First Day */
            first_day: string | null;
            /** Last Day */
            last_day: string | null;
            /** Currency */
            currency: string;
            distance_unit: components["schemas"]["DistanceUnit"];
            status: components["schemas"]["TripStatus"];
            visibility: components["schemas"]["TripVisibility"];
            /** Version */
            version: number;
            /** Daily Drive Limit Minutes */
            daily_drive_limit_minutes: number | null;
            /** Archived */
            archived: boolean;
            /** Draft */
            draft: boolean;
            /**
             * Created
             * Format: date-time
             */
            created: string;
            /**
             * Changed
             * Format: date-time
             */
            changed: string;
            role: components["schemas"]["TripRole"] | null;
            /** Members */
            members: components["schemas"]["MemberResponse"][];
            /** Stops */
            stops: components["schemas"]["StopResponse"][];
            /** Legs */
            legs: components["schemas"]["LegResponse"][];
            /** Items */
            items: components["schemas"]["ItemResponse"][];
            /** Lists */
            lists: components["schemas"]["ListResponse"][];
            /** Photos */
            photos: components["schemas"]["PhotoResponse"][];
            /** Credit */
            credit: string;
            /** Shares */
            shares: components["schemas"]["ShareResponse"][];
            /** Costs */
            costs: components["schemas"]["CostResponse"][];
            /** Hints */
            hints: components["schemas"]["HintResponse"][];
        };
        /**
         * TripRole
         * @description What a member may do. An owner also manages members, public links and
         *     the trip itself; an editor changes its content; a viewer only reads.
         * @enum {string}
         */
        TripRole: "owner" | "editor" | "viewer";
        /**
         * TripStatus
         * @enum {string}
         */
        TripStatus: "idea" | "planned" | "done";
        /** TripSummaryResponse */
        TripSummaryResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Title */
            title: string;
            /** Description */
            description: string;
            /** Cover File Id */
            cover_file_id: string | null;
            /** Start Date */
            start_date: string | null;
            /** End Date */
            end_date: string | null;
            /** First Day */
            first_day: string | null;
            /** Last Day */
            last_day: string | null;
            /** Currency */
            currency: string;
            distance_unit: components["schemas"]["DistanceUnit"];
            status: components["schemas"]["TripStatus"];
            visibility: components["schemas"]["TripVisibility"];
            /** Archived */
            archived: boolean;
            /** Draft */
            draft: boolean;
            role: components["schemas"]["TripRole"] | null;
            /** Countries */
            countries: string[];
            /** Members */
            members: components["schemas"]["MemberResponse"][];
            /** Stops */
            stops: components["schemas"]["SummaryPoint"][];
            /** Nights */
            nights: number;
            /** Distance M */
            distance_m: number;
            /** Open Bookings */
            open_bookings: components["schemas"]["OpenItem"][];
        };
        /**
         * TripVisibility
         * @enum {string}
         */
        TripVisibility: "private" | "instance";
        /** TrustedDeviceResponse */
        TrustedDeviceResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * Created
             * Format: date-time
             */
            created: string;
            /**
             * Expires At
             * Format: date-time
             */
            expires_at: string;
            /** User Agent */
            user_agent: string | null;
            /** Last Used At */
            last_used_at: string | null;
        };
        /**
         * UnitSystem
         * @enum {string}
         */
        UnitSystem: "metric" | "imperial";
        /** UpdateGroupRequest */
        UpdateGroupRequest: {
            /** Name */
            name?: string | null;
            /** Description */
            description?: string | null;
            /** Permissions */
            permissions?: string[] | null;
            /** Member Ids */
            member_ids?: string[] | null;
        };
        /** UpdateOwnProfileRequest */
        UpdateOwnProfileRequest: {
            /** Full Name */
            full_name?: string | null;
            /** Nickname */
            nickname?: string | null;
            /** Show Nickname */
            show_nickname?: boolean | null;
            /** Email */
            email?: string | null;
            language?: components["schemas"]["Language"] | null;
            theme_preset?: components["schemas"]["ThemePreset"] | null;
            theme_surface?: components["schemas"]["ThemeSurface"] | null;
            theme_primary?: components["schemas"]["ThemePrimary"] | null;
            /** Theme Dark Mode */
            theme_dark_mode?: boolean | null;
            /** Map Source Id */
            map_source_id?: string | null;
            /** Reminders By Mail */
            reminders_by_mail?: boolean | null;
        };
        /** UpdateUserRequest */
        UpdateUserRequest: {
            /** Full Name */
            full_name?: string | null;
            /** Nickname */
            nickname?: string | null;
            /** Show Nickname */
            show_nickname?: boolean | null;
            /** Email */
            email?: string | null;
            /** Password */
            password?: string | null;
            /** Permissions */
            permissions?: string[] | null;
            /** Group Ids */
            group_ids?: string[] | null;
            language?: components["schemas"]["Language"] | null;
            /** Is Active */
            is_active?: boolean | null;
        };
        /** UserResponse */
        UserResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Full Name */
            full_name: string;
            /** Nickname */
            nickname: string | null;
            /** Show Nickname */
            show_nickname: boolean;
            /** Display Name */
            display_name: string;
            /** Email */
            email: string;
            /** Is Active */
            is_active: boolean;
            /** Is Systemuser */
            is_systemuser: boolean;
            /** Permissions */
            permissions: string[];
            /** Effective Permissions */
            effective_permissions: string[];
            /** Group Ids */
            group_ids: string[];
            language: components["schemas"]["Language"];
            /** Totp Enabled */
            totp_enabled: boolean;
            /** Totp Mandatory */
            totp_mandatory: boolean;
            /**
             * Created
             * Format: date-time
             */
            created: string;
            /** Last Logged In */
            last_logged_in: string | null;
            /** Avatar Id */
            avatar_id?: string | null;
        };
        /**
         * UserSummaryResponse
         * @description What every signed-in user may see of another account. The display
         *     name is the nickname when the person chose to go by it, otherwise the
         *     full name, which then stays private to the person and the admins.
         */
        UserSummaryResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Display Name */
            display_name: string;
        };
        /** ValidationError */
        ValidationError: {
            /** Location */
            loc: (string | number)[];
            /** Message */
            msg: string;
            /** Error Type */
            type: string;
            /** Input */
            input?: unknown;
            /** Context */
            ctx?: Record<string, never>;
        };
        /** VersionResponse */
        VersionResponse: {
            /** Version */
            version: string;
        };
        /** WebAppIconResponse */
        WebAppIconResponse: {
            /** Src */
            src: string;
            /** Sizes */
            sizes: string;
            /** Type */
            type: string;
            /** Purpose */
            purpose: string;
        };
        /**
         * WebAppManifestResponse
         * @description The web app manifest (W3C Web Application Manifest) that lets a
         *     phone or a desktop browser install the instance as an app under its own
         *     name. Paths are absolute, since the manifest is served below /api while
         *     the app lives at the root.
         */
        WebAppManifestResponse: {
            /** Id */
            id: string;
            /** Name */
            name: string;
            /** Short Name */
            short_name: string;
            /** Lang */
            lang: string;
            /** Dir */
            dir: string;
            /** Start Url */
            start_url: string;
            /** Scope */
            scope: string;
            /** Display */
            display: string;
            /** Theme Color */
            theme_color: string;
            /** Background Color */
            background_color: string;
            /** Icons */
            icons: components["schemas"]["WebAppIconResponse"][];
        };
        /** WebhookDeliveryResponse */
        WebhookDeliveryResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Event */
            event: string;
            /** Status */
            status: string;
            /** Attempts */
            attempts: number;
            /** Next Attempt At */
            next_attempt_at: string | null;
            /** Last Attempt At */
            last_attempt_at: string | null;
            /** Http Status */
            http_status: number | null;
            /** Duration Ms */
            duration_ms: number;
            /** Error */
            error: string | null;
            /**
             * Created
             * Format: date-time
             */
            created: string;
            /** Payload */
            payload: {
                [key: string]: unknown;
            };
        };
        /** WebhookEventResponse */
        WebhookEventResponse: {
            /** Key */
            key: string;
            /** Description */
            description: string;
        };
        /**
         * WebhookSecretResponse
         * @description Answers create and rotate: the only time the secret is shown.
         */
        WebhookSecretResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Name */
            name: string;
            /** Url */
            url: string;
            /** Events */
            events: string[];
            /** Enabled */
            enabled: boolean;
            /**
             * Created
             * Format: date-time
             */
            created: string;
            /**
             * Changed
             * Format: date-time
             */
            changed: string;
            /** Secret */
            secret: string;
        };
        /** WebhookSubscriptionRequest */
        WebhookSubscriptionRequest: {
            /** Name */
            name: string;
            /** Url */
            url: string;
            /** Events */
            events: string[];
            /**
             * Enabled
             * @default true
             */
            enabled: boolean;
        };
        /** WebhookSubscriptionResponse */
        WebhookSubscriptionResponse: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Name */
            name: string;
            /** Url */
            url: string;
            /** Events */
            events: string[];
            /** Enabled */
            enabled: boolean;
            /**
             * Created
             * Format: date-time
             */
            created: string;
            /**
             * Changed
             * Format: date-time
             */
            changed: string;
        };
        /**
         * Weekday
         * @enum {string}
         */
        Weekday: "monday" | "saturday" | "sunday";
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    login_api_v1_auth_login_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PasswordLoginRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LoginResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    login_totp_api_v1_auth_login_totp_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TotpLoginRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LoginResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    passkey_options_api_v1_auth_login_passkey_options_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PasskeyOptionsResponse"];
                };
            };
        };
    };
    login_passkey_api_v1_auth_login_passkey_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PasskeyLoginRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LoginResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    logout_api_v1_auth_logout_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    export_own_data_api_v1_web_users_me_export_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The data as a file. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
        };
    };
    own_deletion_impact_api_v1_web_users_me_deletion_impact_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SelfDeletionImpact"];
                };
            };
        };
    };
    read_me_api_v1_web_users_me_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CurrentUserResponse"];
                };
            };
        };
    };
    delete_own_account_api_v1_web_users_me_delete: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SelfDeletionRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_me_api_v1_web_users_me_patch: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateOwnProfileRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CurrentUserResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    account_deletion_impact_api_v1_web_users__user_id__deletion_impact_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                user_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountDeletionImpact"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_user_api_v1_web_users__user_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                user_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UserResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_user_api_v1_web_users__user_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                user_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_user_api_v1_web_users__user_id__patch: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                user_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateUserRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UserResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    replace_avatar_api_v1_web_users_me_avatar_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": components["schemas"]["Body_replace_avatar_api_v1_web_users_me_avatar_put"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CurrentUserResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    remove_avatar_api_v1_web_users_me_avatar_delete: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CurrentUserResponse"];
                };
            };
        };
    };
    change_password_api_v1_web_users_me_password_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ChangePasswordRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    enroll_totp_api_v1_web_users_me_totp_enroll_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["TotpEnrolRequest"] | null;
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TotpEnrolmentResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    confirm_totp_api_v1_web_users_me_totp_confirm_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TotpConfirmRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TotpConfirmResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    disable_totp_api_v1_web_users_me_totp_disable_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PasswordConfirmationRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_passkeys_api_v1_web_users_me_passkeys_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PasskeyResponse"][];
                };
            };
        };
    };
    register_passkey_api_v1_web_users_me_passkeys_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RegisterPasskeyRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PasskeyResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    passkey_registration_options_api_v1_web_users_me_passkeys_options_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PasskeyOptionsResponse"];
                };
            };
        };
    };
    remove_passkey_api_v1_web_users_me_passkeys__passkey_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                passkey_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    rename_passkey_api_v1_web_users_me_passkeys__passkey_id__patch: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                passkey_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RenamePasskeyRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PasskeyResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_sessions_api_v1_web_users_me_sessions_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SessionResponse"][];
                };
            };
        };
    };
    revoke_other_sessions_api_v1_web_users_me_sessions_delete: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    read_current_session_api_v1_web_users_me_sessions_current_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CurrentSessionResponse"];
                };
            };
        };
    };
    revoke_session_api_v1_web_users_me_sessions__session_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_trusted_devices_api_v1_web_users_me_trusted_devices_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TrustedDeviceResponse"][];
                };
            };
        };
    };
    revoke_all_trusted_devices_api_v1_web_users_me_trusted_devices_delete: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    revoke_trusted_device_api_v1_web_users_me_trusted_devices__device_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                device_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_pats_api_v1_web_users_me_personal_access_tokens_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PatResponse"][];
                };
            };
        };
    };
    create_pat_api_v1_web_users_me_personal_access_tokens_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TokenCreateRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PatCreatedResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    revoke_pat_api_v1_web_users_me_personal_access_tokens__token_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                token_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_own_security_events_api_v1_web_users_me_security_events_get: {
        parameters: {
            query?: {
                limit?: number;
                offset?: number;
                event_type?: components["schemas"]["SecurityEventType"][] | null;
                outcome?: components["schemas"]["SecurityEventOutcome"] | null;
                date_from?: string | null;
                date_to?: string | null;
                sort?: "newest" | "oldest";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Page_SecurityEventResponse_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_own_agent_call_tools_api_v1_web_users_me_agent_calls_tools_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": string[];
                };
            };
        };
    };
    list_own_agent_calls_api_v1_web_users_me_agent_calls_get: {
        parameters: {
            query?: {
                limit?: number;
                offset?: number;
                tool?: string[] | null;
                outcome?: components["schemas"]["AgentCallOutcome"] | null;
                date_from?: string | null;
                date_to?: string | null;
                sort?: "newest" | "oldest";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Page_AgentCallResponse_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_features_api_v1_web_settings_features_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FeatureSettingsSchema"];
                };
            };
        };
    };
    save_features_api_v1_web_settings_features_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["FeatureSettingsSchema"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FeatureSettingsSchema"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_privacy_api_v1_web_settings_privacy_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrivacySettingsSchema"];
                };
            };
        };
    };
    save_privacy_api_v1_web_settings_privacy_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PrivacySettingsSchema"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrivacySettingsSchema"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_retention_api_v1_web_settings_retention_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RetentionSettingsSchema"];
                };
            };
        };
    };
    save_retention_api_v1_web_settings_retention_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RetentionSettingsSchema"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RetentionSettingsSchema"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_backup_retention_api_v1_web_settings_backup_retention_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BackupRetentionResponse"];
                };
            };
        };
    };
    read_maintenance_api_v1_web_settings_maintenance_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MaintenanceResponse"];
                };
            };
        };
    };
    save_maintenance_api_v1_web_settings_maintenance_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MaintenanceRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MaintenanceResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_alerts_api_v1_web_settings_mail_alerts_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AlertResponse"][];
                };
            };
        };
    };
    list_mail_templates_api_v1_web_settings_mail_templates_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MailTemplateKindResponse"][];
                };
            };
        };
    };
    save_mail_templates_api_v1_web_settings_mail_templates__kind__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                kind: components["schemas"]["MailTemplateKind"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    [key: string]: components["schemas"]["MailTemplateTextSchema"];
                };
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    preview_mail_template_api_v1_web_settings_mail_templates__kind__preview_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                kind: components["schemas"]["MailTemplateKind"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MailTemplateTextSchema"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MailTemplatePreviewResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    default_mail_template_api_v1_web_settings_mail_templates__kind__default_get: {
        parameters: {
            query?: {
                locale?: components["schemas"]["Language"];
            };
            header?: never;
            path: {
                kind: components["schemas"]["MailTemplateKind"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MailTemplateLocaleResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    import_mail_template_api_v1_web_settings_mail_templates__kind__import_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                kind: components["schemas"]["MailTemplateKind"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": components["schemas"]["Body_import_mail_template_api_v1_web_settings_mail_templates__kind__import_post"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    export_mail_template_api_v1_web_settings_mail_templates__kind__export_get: {
        parameters: {
            query?: {
                locale?: components["schemas"]["Language"];
            };
            header?: never;
            path: {
                kind: components["schemas"]["MailTemplateKind"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/html": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_logs_api_v1_web_admin_logs_get: {
        parameters: {
            query?: {
                level?: string;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LogEntryResponse"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_legal_versions_api_v1_web_admin_legal__kind__versions_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                kind: components["schemas"]["LegalKind"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LegalVersionResponse"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    publish_legal_page_api_v1_web_admin_legal__kind__post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                kind: components["schemas"]["LegalKind"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LegalPublishRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LegalPageResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    privacy_statement_draft_api_v1_web_admin_legal_privacy_draft_get: {
        parameters: {
            query?: {
                locale?: components["schemas"]["Language"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LegalDraftResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    privacy_acknowledgements_api_v1_web_admin_legal_privacy_acknowledgements_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrivacyAcknowledgementOverviewResponse"];
                };
            };
        };
    };
    own_privacy_status_api_v1_web_users_me_privacy_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrivacyStatusResponse"];
                };
            };
        };
    };
    acknowledge_privacy_api_v1_web_users_me_privacy_acknowledge_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PrivacyAcknowledgeRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    decline_privacy_api_v1_web_users_me_privacy_decline_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    own_consents_api_v1_web_users_me_consents_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ConsentResponse"][];
                };
            };
        };
    };
    grant_consent_api_v1_web_users_me_consents__kind__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                kind: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ConsentResponse"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    withdraw_consent_api_v1_web_users_me_consents__kind__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                kind: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ConsentResponse"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    user_directory_api_v1_web_users_directory_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DirectoryUserResponse"][];
                };
            };
        };
    };
    list_users_api_v1_web_users_get: {
        parameters: {
            query?: {
                /** @description At most this many users. */
                limit?: number | null;
                offset?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UserResponse"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    create_user_api_v1_web_users_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateUserRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UserResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    reset_user_totp_api_v1_web_users__user_id__reset_totp_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                user_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UserResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    replace_user_avatar_api_v1_web_users__user_id__avatar_put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                user_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": components["schemas"]["Body_replace_user_avatar_api_v1_web_users__user_id__avatar_put"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UserResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    remove_user_avatar_api_v1_web_users__user_id__avatar_delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                user_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UserResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    force_logout_user_api_v1_web_users__user_id__logout_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                user_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_permissions_api_v1_web_permissions_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PermissionResponse"][];
                };
            };
        };
    };
    group_directory_api_v1_web_groups_directory_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GroupSummaryResponse"][];
                };
            };
        };
    };
    list_groups_api_v1_web_groups_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GroupResponse"][];
                };
            };
        };
    };
    create_group_api_v1_web_groups_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateGroupRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GroupResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_group_api_v1_web_groups__group_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                group_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_group_api_v1_web_groups__group_id__patch: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                group_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateGroupRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GroupResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_api_keys_api_v1_web_api_keys_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApiKeyResponse"][];
                };
            };
        };
    };
    create_api_key_api_v1_web_api_keys_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TokenCreateRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApiKeyCreatedResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    revoke_api_key_api_v1_web_api_keys__key_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                key_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_security_events_api_v1_web_security_events_get: {
        parameters: {
            query?: {
                user_id?: string | null;
                limit?: number;
                offset?: number;
                event_type?: components["schemas"]["SecurityEventType"][] | null;
                outcome?: components["schemas"]["SecurityEventOutcome"] | null;
                date_from?: string | null;
                date_to?: string | null;
                sort?: "newest" | "oldest";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Page_SecurityEventResponse_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_agent_calls_api_v1_web_agent_calls_get: {
        parameters: {
            query?: {
                user_id?: string | null;
                limit?: number;
                offset?: number;
                tool?: string[] | null;
                outcome?: components["schemas"]["AgentCallOutcome"] | null;
                date_from?: string | null;
                date_to?: string | null;
                sort?: "newest" | "oldest";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Page_AgentCallResponse_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_agent_call_tools_api_v1_web_agent_calls_tools_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": string[];
                };
            };
        };
    };
    read_general_api_v1_web_settings_general_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GeneralSettingsSchema"];
                };
            };
        };
    };
    save_general_api_v1_web_settings_general_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["GeneralSettingsSchema"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GeneralSettingsSchema"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_security_api_v1_web_settings_security_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SecuritySettingsSchema"];
                };
            };
        };
    };
    save_security_api_v1_web_settings_security_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SecuritySettingsSchema"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SecuritySettingsSchema"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_mail_api_v1_web_settings_mail_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MailSettingsResponse"];
                };
            };
        };
    };
    save_mail_api_v1_web_settings_mail_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MailSettingsRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MailSettingsResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    send_test_mail_api_v1_web_settings_mail_test_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["TestMailRequest"] | null;
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_map_services_api_v1_web_settings_map_services_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MapServiceSettingsResponse"];
                };
            };
        };
    };
    save_map_services_api_v1_web_settings_map_services_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MapServiceSettingsRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MapServiceSettingsResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_agents_api_v1_web_settings_agents_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AgentSettingsSchema"];
                };
            };
        };
    };
    save_agents_api_v1_web_settings_agents_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AgentSettingsSchema"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AgentSettingsSchema"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_notifications_api_v1_web_settings_notifications_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NotificationSettingsSchema"];
                };
            };
        };
    };
    save_notifications_api_v1_web_settings_notifications_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NotificationSettingsSchema"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NotificationSettingsSchema"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_banner_api_v1_web_settings_banner_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BannerSettingsSchema"];
                };
            };
        };
    };
    save_banner_api_v1_web_settings_banner_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BannerSettingsSchema"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BannerSettingsSchema"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_host_api_v1_web_admin_host_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HostStatusResponse"];
                };
            };
        };
    };
    read_storage_api_v1_web_admin_storage_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StorageStatusResponse"];
                };
            };
        };
    };
    read_stores_api_v1_web_admin_storage_stores_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StorageSwitchStatusResponse"];
                };
            };
        };
    };
    switch_storage_api_v1_web_admin_storage_switch_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StorageSwitchRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StorageSwitchStatusResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    check_storage_api_v1_web_admin_storage_check_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StorageSwitchStatusResponse"];
                };
            };
        };
    };
    read_backups_api_v1_web_admin_backups_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BackupsResponse"];
                };
            };
        };
    };
    update_backup_config_api_v1_web_admin_backups_config_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BackupConfigSchema"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BackupConfigSchema"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    start_backup_run_api_v1_web_admin_backups_runs_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BackupRunRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RunResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_backup_run_api_v1_web_admin_backups_runs__run_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                run_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RunResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    accept_source_shrink_api_v1_web_admin_backups_sources__source_id__accept_shrink_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                source_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    test_backup_cloud_api_v1_web_admin_backups_cloud_test_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CloudTestResponse"];
                };
            };
        };
    };
    list_webhook_events_api_v1_web_admin_webhooks_events_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WebhookEventResponse"][];
                };
            };
        };
    };
    list_webhooks_api_v1_web_admin_webhooks_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WebhookSubscriptionResponse"][];
                };
            };
        };
    };
    create_webhook_api_v1_web_admin_webhooks_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["WebhookSubscriptionRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WebhookSecretResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_webhook_api_v1_web_admin_webhooks__webhook_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                webhook_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WebhookSubscriptionResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_webhook_api_v1_web_admin_webhooks__webhook_id__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                webhook_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["WebhookSubscriptionRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WebhookSubscriptionResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_webhook_api_v1_web_admin_webhooks__webhook_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                webhook_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    rotate_webhook_secret_api_v1_web_admin_webhooks__webhook_id__rotate_secret_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                webhook_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WebhookSecretResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    test_webhook_api_v1_web_admin_webhooks__webhook_id__test_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                webhook_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WebhookDeliveryResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_webhook_deliveries_api_v1_web_admin_webhooks__webhook_id__deliveries_get: {
        parameters: {
            query?: {
                limit?: number;
                offset?: number;
            };
            header?: never;
            path: {
                webhook_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Page_WebhookDeliveryResponse_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    retry_webhook_delivery_api_v1_web_admin_webhooks__webhook_id__deliveries__delivery_id__retry_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                webhook_id: string;
                delivery_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WebhookDeliveryResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_notices_api_v1_web_admin_notices_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NoticeAdminResponse"][];
                };
            };
        };
    };
    create_notice_api_v1_web_admin_notices_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NoticeRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NoticeAdminResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_notice_api_v1_web_admin_notices__notice_id__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                notice_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NoticeRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NoticeAdminResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_notice_api_v1_web_admin_notices__notice_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                notice_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    notice_acknowledgements_api_v1_web_admin_notices__notice_id__acknowledgements_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                notice_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AcknowledgementOverviewResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    pending_notices_api_v1_web_notices_pending_get: {
        parameters: {
            query?: {
                locale?: components["schemas"]["Language"] | null;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NoticeResponse"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    acknowledge_notice_api_v1_web_notices__notice_id__acknowledge_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                notice_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    upload_file_api_v1_web_files_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": components["schemas"]["Body_upload_file_api_v1_web_files_post"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoredFileResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_file_api_v1_web_files__file_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                file_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StoredFileResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_file_api_v1_web_files__file_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                file_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_file_content_api_v1_web_files__file_id__content_get: {
        parameters: {
            query?: {
                variant?: "original" | "thumbnail";
                disposition?: "inline" | "attachment";
            };
            header?: {
                "if-none-match"?: string | null;
            };
            path: {
                file_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/octet-stream": unknown;
                };
            };
            /** @description Not Modified */
            304: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    resolve_public_id_api_v1_web_resolve__public_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                public_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ResolvedPublicIdResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    inspect_authorization_api_v1_web_oauth_authorize_inspect_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AuthorizationRequestSchema"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AuthorizationPromptResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    decide_authorization_api_v1_web_oauth_authorize_decision_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AuthorizationDecisionRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AuthorizationDecisionResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_connected_apps_api_v1_web_users_me_connected_apps_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ConnectedAppResponse"][];
                };
            };
        };
    };
    revoke_connected_app_api_v1_web_users_me_connected_apps__app_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                app_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_map_sources_api_v1_web_maps_sources_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MapSourceResponse"][];
                };
            };
        };
    };
    list_all_map_sources_api_v1_web_maps_admin_sources_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MapSourceAdminResponse"][];
                };
            };
        };
    };
    create_map_source_api_v1_web_maps_admin_sources_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MapSourceRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MapSourceAdminResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    order_map_sources_api_v1_web_maps_admin_sources_order_put: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MapSourceOrderRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MapSourceAdminResponse"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_map_source_api_v1_web_maps_admin_sources__source_id__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                source_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MapSourceRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MapSourceAdminResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_map_source_api_v1_web_maps_admin_sources__source_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                source_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    map_capabilities_api_v1_web_maps_capabilities_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MapCapabilitiesResponse"];
                };
            };
        };
    };
    map_usage_api_v1_web_maps_admin_usage_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MapUsageResponse"];
                };
            };
        };
    };
    test_map_services_api_v1_web_maps_admin_test_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MapServiceTestResponse"];
                };
            };
        };
    };
    search_places_api_v1_web_maps_search_get: {
        parameters: {
            query: {
                q: string;
                lat?: number | null;
                lon?: number | null;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FoundPlaceResponse"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    reverse_geocode_api_v1_web_maps_reverse_get: {
        parameters: {
            query: {
                lat: number;
                lon: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FoundPlaceResponse"] | null;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    compute_route_api_v1_web_maps_route_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RouteRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RouteResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    find_places_api_v1_web_maps_places_get: {
        parameters: {
            query: {
                category: components["schemas"]["PlaceCategory"][];
                lat?: number | null;
                lon?: number | null;
                /** @description With `leg_id`: search along this leg. */
                trip_id?: string | null;
                leg_id?: string | null;
                radius_m?: number;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FoundPlaceResponse"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_trips_api_v1_web_trips_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripSummaryResponse"][];
                };
            };
        };
    };
    create_trip_api_v1_web_trips_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TripRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_open_trips_api_v1_web_trips_open_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripSummaryResponse"][];
                };
            };
        };
    };
    list_invitations_api_v1_web_trips_invitations_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["InvitationResponse"][];
                };
            };
        };
    };
    list_bookings_api_v1_web_trips_bookings_get: {
        parameters: {
            query?: {
                include_archived?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BookingRow"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_trip_api_v1_web_trips__trip_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_trip_api_v1_web_trips__trip_id__put: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TripRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_trip_api_v1_web_trips__trip_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    move_trip_api_v1_web_trips__trip_id__move_post: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MoveDatesRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    confirm_draft_api_v1_web_trips__trip_id__confirm_post: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    discard_drafts_api_v1_web_trips__trip_id__drafts_delete: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    duplicate_trip_api_v1_web_trips__trip_id__duplicate_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DuplicateTripRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    trip_events_api_v1_web_trips__trip_id__events_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    export_archive_api_v1_web_trips__trip_id__export_tri_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The `.tri` file. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/vnd.tripmaker.trip+zip": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    export_trip_api_v1_web_trips__trip_id__export_json_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    import_trip_api_v1_web_trips_import_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": components["schemas"]["Body_import_trip_api_v1_web_trips_import_post"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    export_gpx_api_v1_web_trips__trip_id__export_gpx_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    export_ics_api_v1_web_trips__trip_id__export_ics_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    import_gpx_api_v1_web_trips__trip_id__import_gpx_post: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": components["schemas"]["Body_import_gpx_api_v1_web_trips__trip_id__import_gpx_post"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RoutedTripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    add_stop_api_v1_web_trips__trip_id__stops_post: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NewStopRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RoutedTripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    reorder_stops_api_v1_web_trips__trip_id__stops_order_put: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["OrderRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RoutedTripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_stop_api_v1_web_trips__trip_id__stops__stop_id__put: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
                stop_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StopRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RoutedTripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_stop_api_v1_web_trips__trip_id__stops__stop_id__delete: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
                stop_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RoutedTripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_leg_api_v1_web_trips__trip_id__legs__leg_id__put: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
                leg_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LegRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RoutedTripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    route_legs_api_v1_web_trips__trip_id__route_post: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RoutedTripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    add_item_api_v1_web_trips__trip_id__items_post: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ItemRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    reorder_items_api_v1_web_trips__trip_id__items_order_put: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["OrderRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    order_day_api_v1_web_trips__trip_id__days__day__order_put: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
                day: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DayOrderRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_item_api_v1_web_trips__trip_id__items__item_id__put: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
                item_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ItemRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_item_api_v1_web_trips__trip_id__items__item_id__delete: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
                item_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    confirm_item_api_v1_web_trips__trip_id__items__item_id__confirm_post: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
                item_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    add_list_api_v1_web_trips__trip_id__lists_post: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ListRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_list_api_v1_web_trips__trip_id__lists__list_id__put: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
                list_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ListRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_list_api_v1_web_trips__trip_id__lists__list_id__delete: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
                list_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    add_photo_api_v1_web_trips__trip_id__photos_post: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PhotoRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_photo_api_v1_web_trips__trip_id__photos__photo_id__put: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
                photo_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PhotoUpdateRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_photo_api_v1_web_trips__trip_id__photos__photo_id__delete: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
                photo_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    add_member_api_v1_web_trips__trip_id__members_post: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MemberRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    change_role_api_v1_web_trips__trip_id__members__member_id__put: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
                member_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MemberRoleRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    remove_member_api_v1_web_trips__trip_id__members__member_id__delete: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
                member_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    accept_invitation_api_v1_web_trips__trip_id__accept_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    decline_invitation_api_v1_web_trips__trip_id__decline_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    leave_trip_api_v1_web_trips__trip_id__leave_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    share_trip_api_v1_web_trips__trip_id__shares_post: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ShareRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    revoke_share_api_v1_web_trips__trip_id__shares__share_id__delete: {
        parameters: {
            query: {
                /** @description The version of the trip the change is based on. */
                version: number;
            };
            header?: never;
            path: {
                /** @description The public id of the trip. */
                trip_id: string;
                share_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    public_info_api_v1_public_info_get: {
        parameters: {
            query?: {
                locale?: components["schemas"]["Language"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PublicInfoResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    public_manifest_api_v1_public_manifest_webmanifest_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/manifest+json": components["schemas"]["WebAppManifestResponse"];
                };
            };
        };
    };
    public_banner_api_v1_public_banner_get: {
        parameters: {
            query?: {
                locale?: components["schemas"]["Language"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PublicBannerResponse"] | null;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    public_login_background_api_v1_public_branding_login_background_get: {
        parameters: {
            query?: never;
            header?: {
                "if-none-match"?: string | null;
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "image/webp": unknown;
                };
            };
            /** @description Not Modified */
            304: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Not Found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_legal_page_api_v1_public_legal__kind__get: {
        parameters: {
            query?: {
                locale?: components["schemas"]["Language"];
            };
            header?: never;
            path: {
                kind: components["schemas"]["LegalKind"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LegalPageResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_public_trip_api_v1_public_trips__token__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                token: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PublicTripResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_public_map_sources_api_v1_public_trips__token__map_sources_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                token: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MapSourceResponse"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    pat_version_api_v1_pat_version_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["VersionResponse"];
                };
            };
        };
    };
    pat_me_api_v1_pat_users_me_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UserSummaryResponse"];
                };
            };
        };
    };
    key_whoami_api_v1_key_whoami_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UserSummaryResponse"];
                };
            };
        };
    };
    health_health_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HealthResponse"];
                };
            };
        };
    };
    ready_ready_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HealthResponse"];
                };
            };
        };
    };
}
