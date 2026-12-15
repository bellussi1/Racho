REVOKE ALL ON SEQUENCE "public"."todos_id_seq" FROM "anon";

REVOKE ALL ON SEQUENCE "public"."todos_id_seq" FROM "authenticated";

REVOKE ALL ON SEQUENCE "public"."todos_id_seq" FROM "service_role";

GRANT UPDATE ON SEQUENCE "public"."todos_id_seq" TO "service_role";

REVOKE ALL ON TABLE "public"."todos" FROM "anon";

GRANT SELECT ON TABLE "public"."todos" TO "anon";

REVOKE ALL ON TABLE "public"."todos" FROM "authenticated";

GRANT SELECT ON TABLE "public"."todos" TO "authenticated";

REVOKE ALL ON TABLE "public"."todos" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."todos" TO "service_role";
