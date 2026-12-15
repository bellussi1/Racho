CREATE TABLE "public"."auth_codes" (
  "digest"     text NOT NULL,
  "user_id"    text NOT NULL,
  "expires_at" text NOT NULL,
  CONSTRAINT "auth_codes_pkey" PRIMARY KEY (digest)
);

ALTER TABLE "public"."auth_codes"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."auth_codes" FROM "anon", "authenticated";

CREATE TABLE "public"."groups" (
  "id"       text    NOT NULL,
  "owner_id" text    NOT NULL,
  "version"  integer NOT NULL,
  "data"     text    NOT NULL,
  CONSTRAINT "groups_check1" CHECK ((((data)::jsonb ->> 'ownerId'::text) = owner_id)),
  CONSTRAINT "groups_check2" CHECK (((((data)::jsonb ->> 'version'::text))::integer = version)),
  CONSTRAINT "groups_check" CHECK ((((data)::jsonb ->> 'id'::text) = id)),
  CONSTRAINT "groups_pkey" PRIMARY KEY (id),
  CONSTRAINT "groups_version_check" CHECK ((version >= 1))
);

ALTER TABLE "public"."groups"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."groups" FROM "anon", "authenticated";

CREATE TABLE "public"."invites" (
  "digest"     text NOT NULL,
  "group_id"   text NOT NULL,
  "person_id"  text NOT NULL,
  "expires_at" text NOT NULL,
  CONSTRAINT "invites_group_id_person_id_key" UNIQUE (group_id, person_id),
  CONSTRAINT "invites_pkey" PRIMARY KEY (digest)
);

ALTER TABLE "public"."invites"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."invites" FROM "anon", "authenticated";

CREATE TABLE "public"."oauth_states" (
  "digest"       text NOT NULL,
  "link_user_id" text,
  "return_to"    text NOT NULL DEFAULT '/'::text,
  "expires_at"   text NOT NULL,
  CONSTRAINT "oauth_states_pkey" PRIMARY KEY (digest)
);

ALTER TABLE "public"."oauth_states"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."oauth_states" FROM "anon", "authenticated";

CREATE TABLE "public"."rate_limits" (
  "key"          text    NOT NULL,
  "window_start" integer NOT NULL,
  "count"        integer NOT NULL,
  CONSTRAINT "rate_limits_pkey" PRIMARY KEY (key)
);

ALTER TABLE "public"."rate_limits"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."rate_limits" FROM "anon", "authenticated";

CREATE TABLE "public"."revisions" (
  "group_id"     text    NOT NULL,
  "version"      integer NOT NULL,
  "user_id"      text    NOT NULL,
  "occurred"     text    NOT NULL,
  "operation_id" text    NOT NULL,
  "request_hash" text    NOT NULL,
  "data"         text    NOT NULL,
  CONSTRAINT "revisions_pkey" PRIMARY KEY (group_id, VERSION),
  CONSTRAINT "revisions_user_id_operation_id_key" UNIQUE (user_id, operation_id)
);

ALTER TABLE "public"."revisions"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."revisions" FROM "anon", "authenticated";

CREATE TABLE "public"."sessions" (
  "digest"     text NOT NULL,
  "user_id"    text NOT NULL,
  "expires_at" text NOT NULL,
  "created_at" text NOT NULL,
  CONSTRAINT "sessions_pkey" PRIMARY KEY (digest)
);

ALTER TABLE "public"."sessions"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."sessions" FROM "anon", "authenticated";

CREATE TABLE "public"."users" (
  "id"         text NOT NULL,
  "name"       text NOT NULL,
  "email"      text,
  "google_sub" text,
  "picture"    text,
  "created_at" text NOT NULL,
  CONSTRAINT "users_email_key" UNIQUE (email),
  CONSTRAINT "users_google_sub_key" UNIQUE (google_sub),
  CONSTRAINT "users_name_check" CHECK (((length(name) >= 1) AND (length(name) <= 80))),
  CONSTRAINT "users_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."users"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."users" FROM "anon", "authenticated";

ALTER TABLE "public"."invites"
  ADD CONSTRAINT "invites_group_id_fkey" FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE CASCADE;

ALTER TABLE "public"."revisions"
  ADD CONSTRAINT "revisions_group_id_fkey" FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE CASCADE;

ALTER TABLE "public"."auth_codes"
  ADD CONSTRAINT "auth_codes_user_id_fkey" FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."groups"
  ADD CONSTRAINT "groups_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES public.users(id);

ALTER TABLE "public"."oauth_states"
  ADD CONSTRAINT "oauth_states_link_user_id_fkey" FOREIGN KEY (link_user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."revisions"
  ADD CONSTRAINT "revisions_user_id_fkey" FOREIGN KEY (user_id) REFERENCES public.users(id);

ALTER TABLE "public"."sessions"
  ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

CREATE INDEX invites_group ON public.invites USING btree (group_id);

CREATE INDEX revisions_group ON public.revisions USING btree (group_id, VERSION DESC);

CREATE INDEX sessions_user ON public.sessions USING btree (user_id);

REVOKE ALL ON TABLE "public"."auth_codes" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."auth_codes" TO "postgres";

REVOKE ALL ON TABLE "public"."auth_codes" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."auth_codes" TO "service_role";

REVOKE ALL ON TABLE "public"."groups" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."groups" TO "postgres";

REVOKE ALL ON TABLE "public"."groups" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."groups" TO "service_role";

REVOKE ALL ON TABLE "public"."invites" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."invites" TO "postgres";

REVOKE ALL ON TABLE "public"."invites" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."invites" TO "service_role";

REVOKE ALL ON TABLE "public"."oauth_states" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."oauth_states" TO "postgres";

REVOKE ALL ON TABLE "public"."oauth_states" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."oauth_states" TO "service_role";

REVOKE ALL ON TABLE "public"."rate_limits" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."rate_limits" TO "postgres";

REVOKE ALL ON TABLE "public"."rate_limits" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."rate_limits" TO "service_role";

REVOKE ALL ON TABLE "public"."revisions" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."revisions" TO "postgres";

REVOKE ALL ON TABLE "public"."revisions" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."revisions" TO "service_role";

REVOKE ALL ON TABLE "public"."sessions" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."sessions" TO "postgres";

REVOKE ALL ON TABLE "public"."sessions" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."sessions" TO "service_role";

REVOKE ALL ON TABLE "public"."users" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."users" TO "postgres";

REVOKE ALL ON TABLE "public"."users" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."users" TO "service_role";
