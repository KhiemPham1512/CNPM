"""Check database schema against models"""
from sqlalchemy import create_engine, inspect
from dotenv import load_dotenv
import os

load_dotenv('.env')

engine = create_engine(os.getenv('DATABASE_URI'))
inspector = inspect(engine)

# Check critical tables
tables_to_check = ['syllabus', 'syllabus_version', 'user', 'role', 'subject', 'program']

for table_name in tables_to_check:
    print(f"\n{'='*70}")
    print(f"Table: {table_name}")
    print(f"{'='*70}")
    
    if table_name not in inspector.get_table_names():
        print(f"  ⚠ WARNING: Table '{table_name}' does not exist!")
        continue
    
    cols = inspector.get_columns(table_name)
    print(f"Columns ({len(cols)}):")
    for c in cols:
        nullable = 'NULL' if c['nullable'] else 'NOT NULL'
        print(f"  {c['name']:30} {str(c['type']):25} {nullable:10}")
    
    # Check foreign keys
    fks = inspector.get_foreign_keys(table_name)
    if fks:
        print(f"\nForeign Keys ({len(fks)}):")
        for fk in fks:
            print(f"  {fk['constrained_columns']} -> {fk['referred_table']}.{fk['referred_columns']}")
    
    # Check indexes
    indexes = inspector.get_indexes(table_name)
    if indexes:
        print(f"\nIndexes ({len(indexes)}):")
        for idx in indexes:
            unique = 'UNIQUE' if idx['unique'] else ''
            print(f"  {idx['name']:40} {unique:10} {idx['column_names']}")

print(f"\n{'='*70}")
print("Summary:")
print(f"{'='*70}")
all_tables = inspector.get_table_names()
print(f"Total tables in database: {len(all_tables)}")
print(f"Tables: {', '.join(sorted(all_tables))}")
