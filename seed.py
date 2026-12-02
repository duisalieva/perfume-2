"""Repeatable demo fixtures. Adds sample rows without touching existing records.

All seeded products, shops, prices and users are explicitly DEMO data.
Never creates a publicly documented reusable password.
"""
import secrets
from werkzeug.security import generate_password_hash
from db import get_connection


def seed_db():
    conn = get_connection()
    try:
        with conn:
            with conn.cursor() as cur:
                # Ten sample accounts and a strict 1:1 profile for each.
                for number in range(1, 11):
                    username = f"demo_user_{number:02d}"
                    cur.execute("SELECT id FROM users WHERE username = %s", (username,))
                    row = cur.fetchone()
                    if row:
                        user_id = row[0]
                    else:
                        # Seeded demo accounts are intentionally not loginable with
                        # a common hard-coded password. Sign up for testing instead.
                        password_hash = generate_password_hash(secrets.token_urlsafe(32))
                        cur.execute("""
                            INSERT INTO users (username, password_hash)
                            VALUES (%s, %s) RETURNING id
                        """, (username, password_hash))
                        user_id = cur.fetchone()[0]
                    cur.execute("""
                        INSERT INTO user_profiles
                            (user_id, display_name, favorite_fragrance_family)
                        VALUES (%s, %s, %s)
                        ON CONFLICT (user_id) DO NOTHING
                    """, (user_id, f"Demo User {number:02d}", "Floral"))

                # Ten clearly labelled demo perfumes (never overwrite real perfumes).
                perfume_ids = []
                for number in range(1, 11):
                    name = f"Demo Eau {number:02d}"
                    cur.execute("""
                        SELECT id FROM postgres_sabog_table
                        WHERE brand = %s AND name = %s ORDER BY id LIMIT 1
                    """, ("Demo Fragrance House", name))
                    row = cur.fetchone()
                    if row:
                        perfume_id = row[0]
                    else:
                        cur.execute("""
                            INSERT INTO postgres_sabog_table
                                (brand, name, concentration, volume_ml, status)
                            VALUES (%s, %s, %s, %s, %s) RETURNING id
                        """, ("Demo Fragrance House", name, "EDP", 100, "wishlist"))
                        perfume_id = cur.fetchone()[0]
                    perfume_ids.append(perfume_id)

                # Ten demo shops in addition to the two original real store names.
                retailer_ids = []
                for number in range(1, 11):
                    name = f"Demo Retailer {number:02d}"
                    url = f"https://example.com/demo-retailer-{number:02d}"
                    cur.execute("""
                        INSERT INTO retailers (name, website_url)
                        VALUES (%s, %s)
                        ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
                        RETURNING id
                    """, (name, url))
                    retailer_ids.append(cur.fetchone()[0])

                # Twenty offers. Every perfume appears in two different retailers,
                # and every retailer carries two perfumes: real M:N cardinality.
                for index, perfume_id in enumerate(perfume_ids):
                    for offset in (0, 1):
                        retailer_index = (index + offset) % len(retailer_ids)
                        retailer_id = retailer_ids[retailer_index]
                        number = index + 1
                        demo_url = (f"https://example.com/demo-offer-"
                                    f"{number:02d}-{retailer_index + 1:02d}")
                        price = 20000 + index * 1200 + offset * 900
                        cur.execute("""
                            INSERT INTO price_offers
                                (perfume_id, retailer_id, volume_ml,
                                 price_kzt, product_url, is_available)
                            VALUES (%s, %s, 100, %s, %s, TRUE)
                            ON CONFLICT (perfume_id, retailer_id, volume_ml)
                            DO NOTHING
                        """, (perfume_id, retailer_id, price, demo_url))
    finally:
        conn.close()


if __name__ == "__main__":
    from db import init_db
    init_db()
    seed_db()
    print("Demo data seeded without deleting existing records.")
