"""Dependency-free contract checks (not substitutes for Docker/Postman E2E tests)."""
import ast
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class ProjectContractTests(unittest.TestCase):
    def test_compiles_all_python_sources(self):
        for name in ('app.py', 'db.py', 'seed.py', 'auth_routes.py'):
            with self.subTest(name=name):
                ast.parse((ROOT / name).read_text(encoding='utf-8'))

    def test_every_non_auth_write_route_has_jwt_decorator(self):
        public_writes = {'/api/auth/login', '/api/auth/signup'}
        seen = 0
        for name in ('app.py', 'auth_routes.py'):
            module = ast.parse((ROOT / name).read_text(encoding='utf-8'))
            for fn in module.body:
                if not isinstance(fn, ast.FunctionDef):
                    continue
                for dec in fn.decorator_list:
                    if not (isinstance(dec, ast.Call) and isinstance(dec.func, ast.Attribute) and dec.func.attr == 'route'):
                        continue
                    path = ast.literal_eval(dec.args[0])
                    methods = ['GET']
                    for keyword in dec.keywords:
                        if keyword.arg == 'methods':
                            methods = ast.literal_eval(keyword.value)
                    if not set(methods).intersection({'POST', 'PUT', 'PATCH', 'DELETE'}):
                        continue
                    seen += 1
                    if path in public_writes:
                        continue
                    self.assertTrue(any(
                        isinstance(w, ast.Call) and isinstance(w.func, ast.Name) and w.func.id == 'jwt_required'
                        for w in fn.decorator_list
                    ), f'Unprotected route: {name}: {path}')
        self.assertGreaterEqual(seen, 18)

    def test_relations_and_seed_present(self):
        sql = (ROOT / 'db.py').read_text()
        seed = (ROOT / 'seed.py').read_text()
        for table in ['postgres_sabog_table', 'retailers', 'price_offers', 'users', 'user_profiles']:
            self.assertIn('CREATE TABLE IF NOT EXISTS ' + table, sql)
        self.assertIn('user_id INTEGER PRIMARY KEY REFERENCES users(id)', sql)
        self.assertIn('REFERENCES postgres_sabog_table(id)', sql)
        self.assertIn('REFERENCES retailers(id)', sql)
        self.assertIn('range(1, 11)', seed)
        self.assertIn('for offset in (0, 1)', seed)

    def test_three_services_and_frontend_routes(self):
        compose = (ROOT / 'compose.yaml').read_text()
        self.assertIn('  frontend:', compose)
        self.assertIn('  backend:', compose)
        self.assertIn('  sabog_docker_db:', compose)
        self.assertIn('perfume_data:', compose)
        app = (ROOT / 'frontend/src/App.jsx').read_text()
        for route in ('/profile', '/perfumes', '/login', '/signup'):
            self.assertIn('path="' + route + '"', app)
        self.assertIn('<ProtectedRoute />', app)

    def test_postman_collection(self):
        p = ROOT / 'postman/Perfume_Price_Tracker_JWT.postman_collection.json'
        collection = json.loads(p.read_text(encoding='utf-8'))
        requests = [item for folder in collection['item'] for item in folder['item']]
        self.assertEqual(len(requests), 42)
        paths = [item['request']['url']['raw'] for item in requests]
        for path in ('/api/auth/signup', '/api/auth/login', '/api/profile', '/api/auth/password', '/api/price-offers'):
            self.assertTrue(any(path in p for p in paths), path)

    def test_no_private_env_in_project(self):
        self.assertFalse((ROOT / '.env').exists())
        self.assertTrue((ROOT / '.env.example').exists())


if __name__ == '__main__':
    unittest.main()
