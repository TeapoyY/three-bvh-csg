import { Vector3, Triangle, Line3 } from 'three';
import { CDTTriangleSplitter } from '../src';

describe( 'CDTTriangleSplitter', () => {

	let splitter;
	beforeEach( () => {

		splitter = new CDTTriangleSplitter();

	} );

	afterEach( () => {

		splitter.reset();

	} );

	// ---- Basic correctness utilities ----

	function expectTriangleCount( t, count ) {

		expect( t.triangles ).toHaveLength( count );

	}

	function expectTrianglesExist( t ) {

		expect( t.triangles.length ).toBeGreaterThan( 0 );

	}

	function expectNoDuplicateIndices( t ) {

		const idx = new Set();
		for ( let i = 0; i < t.triangles.length; i ++ ) {

			const tri = t.triangles[ i ];
			[ tri.a, tri.b, tri.c ].forEach( p => {

				const key = `${ p.x.toFixed( 9 ) },${ p.y.toFixed( 9 ) },${ p.z.toFixed( 9 ) }`;
				idx.add( key );

			} );

		}

		return idx.size;

	}

	function expectTriangleArea( tri, minArea ) {

		const a = new Vector3();
		const b = new Vector3();
		const c = new Vector3();
		tri.getNormal( a );
		tri.getNormal( b );
		tri.getNormal( c );
		// area = 0.5 * |cross(b-a, c-a)|
		const ab = new Vector3().subVectors( b, a );
		const ac = new Vector3().subVectors( c, a );
		const cross = new Vector3().crossVectors( ab, ac );
		const area = cross.length() / 2;
		expect( area ).toBeGreaterThan( minArea );

	}

	// ---- Basic splitting ----

	it( 'splits a simple triangle by a constraint edge through the middle', () => {

		// Base triangle: unit triangle in XY plane at z=0
		const base = new Triangle(
			new Vector3( 0, 0, 0 ),
			new Vector3( 1, 0, 0 ),
			new Vector3( 0, 1, 0 ),
		);

		splitter.initialize( base, 0, 1, 2 );

		// Add a constraint edge that cuts through the triangle
		const edge = new Line3(
			new Vector3( - 0.1, 0.5, 0 ),
			new Vector3( 0.6, 0.5, 0 ),
		);
		splitter.addConstraintEdge( edge );
		splitter.triangulate();

		// Should be split into at least 2 triangles
		expectTrianglesExist( splitter );
		expect( splitter.triangles.length ).toBeGreaterThanOrEqual( 2 );

	} );

	it( 'produces valid non-degenerate triangles after splitting', () => {

		const base = new Triangle(
			new Vector3( 0, 0, 0 ),
			new Vector3( 1, 0, 0 ),
			new Vector3( 0, 1, 0 ),
		);

		splitter.initialize( base, 0, 1, 2 );

		const edge = new Line3(
			new Vector3( 0.2, 0.2, 0 ),
			new Vector3( 0.8, 0.2, 0 ),
		);
		splitter.addConstraintEdge( edge );
		splitter.triangulate();

		for ( let i = 0; i < splitter.triangles.length; i ++ ) {

			const tri = splitter.triangles[ i ];
			const a = tri.a.clone();
			const b = tri.b.clone();
			const c = tri.c.clone();
			const ab = new Vector3().subVectors( b, a );
			const ac = new Vector3().subVectors( c, a );
			const cross = new Vector3().crossVectors( ab, ac );
			const area = cross.length() / 2;

			// Triangles should have non-zero (positive) area
			expect( area ).toBeGreaterThan( 1e-15 );
		}

	} );

	it( 'produces all vertices that lie on the base triangle plane (Z=0)', () => {

		const base = new Triangle(
			new Vector3( 0, 0, 0 ),
			new Vector3( 1, 0, 0 ),
			new Vector3( 0, 1, 0 ),
		);

		splitter.initialize( base, 0, 1, 2 );

		const edge = new Line3(
			new Vector3( - 0.1, 0.5, 0 ),
			new Vector3( 1.1, 0.5, 0 ),
		);
		splitter.addConstraintEdge( edge );
		splitter.triangulate();

		for ( let i = 0; i < splitter.triangles.length; i ++ ) {

			const tri = splitter.triangles[ i ];
			[ tri.a, tri.b, tri.c ].forEach( p => {

				expect( p.z ).toBeCloseTo( 0, 10 );

			} );

		}

	} );

	// ---- Identical triangles ----

	it( 'handles constraint edge that lies exactly on a base triangle edge', () => {

		const base = new Triangle(
			new Vector3( 0, 0, 0 ),
			new Vector3( 1, 0, 0 ),
			new Vector3( 0, 1, 0 ),
		);

		splitter.initialize( base, 0, 1, 2 );

		// Constraint edge exactly on the base edge (0,0)-(1,0)
		const edge = new Line3(
			new Vector3( 0.0, 0.0, 0 ),
			new Vector3( 1.0, 0.0, 0 ),
		);
		splitter.addConstraintEdge( edge );
		splitter.triangulate();

		// Should not crash and should return at least the base triangle
		expectTrianglesExist( splitter );

	} );

	it( 'handles identical constraint edge added twice (duplicate)', () => {

		const base = new Triangle(
			new Vector3( 0, 0, 0 ),
			new Vector3( 1, 0, 0 ),
			new Vector3( 0, 1, 0 ),
		);

		splitter.initialize( base, 0, 1, 2 );

		const edge = new Line3(
			new Vector3( 0.25, 0.0, 0 ),
			new Vector3( 0.75, 0.0, 0 ),
		);
		splitter.addConstraintEdge( edge );
		splitter.addConstraintEdge( edge ); // duplicate
		splitter.triangulate();

		expectTrianglesExist( splitter );

	} );

	// ---- Parallel triangles ----

	it( 'handles base triangle parallel to XY plane (flat in Z)', () => {

		const base = new Triangle(
			new Vector3( 0, 0, 5 ),
			new Vector3( 1, 0, 5 ),
			new Vector3( 0, 1, 5 ),
		);

		splitter.initialize( base, 0, 1, 2 );

		const edge = new Line3(
			new Vector3( 0.2, 0.2, 5 ),
			new Vector3( 0.8, 0.8, 5 ),
		);
		splitter.addConstraintEdge( edge );
		splitter.triangulate();

		expectTrianglesExist( splitter );

		// All vertices should be at z=5
		for ( let i = 0; i < splitter.triangles.length; i ++ ) {

			const tri = splitter.triangles[ i ];
			[ tri.a, tri.b, tri.c ].forEach( p => {

				expect( p.z ).toBeCloseTo( 5, 10 );

			} );

		}

	} );

	it( 'handles two parallel constraint edges', () => {

		const base = new Triangle(
			new Vector3( 0, 0, 0 ),
			new Vector3( 1, 0, 0 ),
			new Vector3( 0, 1, 0 ),
		);

		splitter.initialize( base, 0, 1, 2 );

		const edge1 = new Line3(
			new Vector3( 0.2, 0.0, 0 ),
			new Vector3( 0.2, 1.0, 0 ),
		);
		const edge2 = new Line3(
			new Vector3( 0.6, 0.0, 0 ),
			new Vector3( 0.6, 1.0, 0 ),
		);
		splitter.addConstraintEdge( edge1 );
		splitter.addConstraintEdge( edge2 );
		splitter.triangulate();

		// Should produce at least 3 triangles (split into 3 vertical strips)
		expectTrianglesExist( splitter );
		expect( splitter.triangles.length ).toBeGreaterThanOrEqual( 3 );

	} );

	// ---- Vertex-intersecting triangles ----

	it( 'handles constraint edge endpoint exactly at a base vertex', () => {

		const base = new Triangle(
			new Vector3( 0, 0, 0 ),
			new Vector3( 1, 0, 0 ),
			new Vector3( 0, 1, 0 ),
		);

		splitter.initialize( base, 0, 1, 2 );

		// Edge starts exactly at vertex (0,0,0)
		const edge = new Line3(
			new Vector3( 0.0, 0.0, 0.0 ),
			new Vector3( 0.5, 0.5, 0.0 ),
		);
		splitter.addConstraintEdge( edge );
		splitter.triangulate();

		expectTrianglesExist( splitter );

	} );

	it( 'handles constraint edge endpoint at interior of base edge', () => {

		const base = new Triangle(
			new Vector3( 0, 0, 0 ),
			new Vector3( 1, 0, 0 ),
			new Vector3( 0, 1, 0 ),
		);

		splitter.initialize( base, 0, 1, 2 );

		// Edge starts at midpoint of base edge (0.5, 0, 0)
		const edge = new Line3(
			new Vector3( 0.5, 0.0, 0.0 ),
			new Vector3( 0.5, 0.5, 0.0 ),
		);
		splitter.addConstraintEdge( edge );
		splitter.triangulate();

		expectTrianglesExist( splitter );

	} );

	it( 'handles multiple constraint edges that form a Y-intersection', () => {

		const base = new Triangle(
			new Vector3( 0, 0, 0 ),
			new Vector3( 1, 0, 0 ),
			new Vector3( 0.5, 1, 0 ),
		);

		splitter.initialize( base, 0, 1, 2 );

		// Three edges meeting at a point inside the triangle
		const cx = 0.5, cy = 0.3;
		const edge1 = new Line3(
			new Vector3( cx, cy, 0 ),
			new Vector3( 0.0, 0.0, 0 ),
		);
		const edge2 = new Line3(
			new Vector3( cx, cy, 0 ),
			new Vector3( 1.0, 0.0, 0 ),
		);
		const edge3 = new Line3(
			new Vector3( cx, cy, 0 ),
			new Vector3( 0.5, 1.0, 0 ),
		);
		splitter.addConstraintEdge( edge1 );
		splitter.addConstraintEdge( edge2 );
		splitter.addConstraintEdge( edge3 );
		splitter.triangulate();

		// Should produce at least 3 triangles
		expectTrianglesExist( splitter );
		expect( splitter.triangles.length ).toBeGreaterThanOrEqual( 3 );

	} );

	// ---- Coplanar triangles ----

	it( 'handles base triangle coplanar with XY plane but elevated (z != 0)', () => {

		const base = new Triangle(
			new Vector3( 0, 0, 2 ),
			new Vector3( 1, 0, 2 ),
			new Vector3( 0, 1, 2 ),
		);

		splitter.initialize( base, 0, 1, 2 );

		const edge = new Line3(
			new Vector3( 0.1, 0.1, 2 ),
			new Vector3( 0.9, 0.1, 2 ),
		);
		splitter.addConstraintEdge( edge );
		splitter.triangulate();

		expectTrianglesExist( splitter );

	} );

	it( 'handles three constraint edges forming a closed polygon inside the base triangle', () => {

		const base = new Triangle(
			new Vector3( 0, 0, 0 ),
			new Vector3( 1, 0, 0 ),
			new Vector3( 0, 1, 0 ),
		);

		splitter.initialize( base, 0, 1, 2 );

		// Square hole inside the triangle
		const h = 0.2; // inset from edges
		const e1 = new Line3(
			new Vector3( h, h, 0 ),
			new Vector3( 1 - h, h, 0 ),
		);
		const e2 = new Line3(
			new Vector3( 1 - h, h, 0 ),
			new Vector3( 1 - h, 1 - h, 0 ),
		);
		const e3 = new Line3(
			new Vector3( 1 - h, 1 - h, 0 ),
			new Vector3( h, h, 0 ),
		);
		splitter.addConstraintEdge( e1 );
		splitter.addConstraintEdge( e2 );
		splitter.addConstraintEdge( e3 );
		splitter.triangulate();

		// Should triangulate without crashing
		expectTrianglesExist( splitter );
		expect( splitter.triangles.length ).toBeGreaterThanOrEqual( 1 );

	} );

	// ---- Overlapping vertices and edges ----

	it( 'handles constraint edge with both endpoints on base triangle boundary', () => {

		const base = new Triangle(
			new Vector3( 0, 0, 0 ),
			new Vector3( 1, 0, 0 ),
			new Vector3( 0, 1, 0 ),
		);

		splitter.initialize( base, 0, 1, 2 );

		// Edge from one boundary point to another boundary point
		const edge = new Line3(
			new Vector3( 0.3, 0.0, 0.0 ),
			new Vector3( 0.0, 0.3, 0.0 ),
		);
		splitter.addConstraintEdge( edge );
		splitter.triangulate();

		expectTrianglesExist( splitter );

	} );

	it( 'handles two constraint edges sharing an endpoint inside the triangle', () => {

		const base = new Triangle(
			new Vector3( 0, 0, 0 ),
			new Vector3( 1, 0, 0 ),
			new Vector3( 0, 1, 0 ),
		);

		splitter.initialize( base, 0, 1, 2 );

		const cx = 0.3, cy = 0.3;
		const edge1 = new Line3(
			new Vector3( cx, cy, 0 ),
			new Vector3( 0.0, 0.0, 0 ),
		);
		const edge2 = new Line3(
			new Vector3( cx, cy, 0 ),
			new Vector3( 1.0, 0.0, 0 ),
		);
		splitter.addConstraintEdge( edge1 );
		splitter.addConstraintEdge( edge2 );
		splitter.triangulate();

		expectTrianglesExist( splitter );
		expect( splitter.triangles.length ).toBeGreaterThanOrEqual( 2 );

	} );

	it( 'handles a constraint edge that exactly crosses another constraint edge (X intersection)', () => {

		const base = new Triangle(
			new Vector3( 0, 0, 0 ),
			new Vector3( 1, 0, 0 ),
			new Vector3( 0, 1, 0 ),
		);

		splitter.initialize( base, 0, 1, 2 );

		const edge1 = new Line3(
			new Vector3( 0.2, 0.2, 0 ),
			new Vector3( 0.8, 0.8, 0 ),
		);
		const edge2 = new Line3(
			new Vector3( 0.2, 0.8, 0 ),
			new Vector3( 0.8, 0.2, 0 ),
		);
		splitter.addConstraintEdge( edge1 );
		splitter.addConstraintEdge( edge2 );
		splitter.triangulate();

		// Should produce at least 4 triangles (cross-shaped split)
		expectTrianglesExist( splitter );
		expect( splitter.triangles.length ).toBeGreaterThanOrEqual( 4 );

	} );

	// ---- Reset / reuse ----

	it( 'reset() clears all triangles and constraints', () => {

		const base = new Triangle(
			new Vector3( 0, 0, 0 ),
			new Vector3( 1, 0, 0 ),
			new Vector3( 0, 1, 0 ),
		);

		splitter.initialize( base, 0, 1, 2 );
		splitter.addConstraintEdge( new Line3( new Vector3( 0.25, 0.0, 0 ), new Vector3( 0.75, 0.0, 0 ) ) );
		splitter.triangulate();
		expect( splitter.triangles.length ).toBeGreaterThan( 0 );

		splitter.reset();
		expect( splitter.triangles ).toHaveLength( 0 );
		expect( splitter.constrainedEdges ).toHaveLength( 0 );

	} );

	it( 'can be reused after reset() for a new triangulation', () => {

		const base = new Triangle(
			new Vector3( 0, 0, 0 ),
			new Vector3( 1, 0, 0 ),
			new Vector3( 0, 1, 0 ),
		);

		// First use
		splitter.initialize( base, 0, 1, 2 );
		splitter.addConstraintEdge( new Line3( new Vector3( 0.5, 0.0, 0 ), new Vector3( 0.5, 1.0, 0 ) ) );
		splitter.triangulate();
		const count1 = splitter.triangles.length;

		// Reset and reuse
		splitter.reset();
		splitter.initialize( base, 0, 1, 2 );
		splitter.addConstraintEdge( new Line3( new Vector3( 0.25, 0.0, 0 ), new Vector3( 0.25, 1.0, 0 ) ) );
		splitter.triangulate();

		expect( splitter.triangles.length ).toBeGreaterThan( 0 );
		// Both should produce valid triangulations (may differ in count)
		expect( count1 ).toBeGreaterThan( 0 );

	} );

	// ---- Non-Zero Z coordinate (3D plane) ----

	it( 'works on a triangle not in the XY plane (angled in 3D)', () => {

		// Triangle tilted in 3D
		const base = new Triangle(
			new Vector3( 0, 0, 0 ),
			new Vector3( 1, 0, 0.5 ),
			new Vector3( 0, 1, 0.5 ),
		);

		splitter.initialize( base, 0, 1, 2 );

		// Edge spanning the triangle interior at different Z
		const edge = new Line3(
			new Vector3( 0.2, 0.2, 0.15 ),
			new Vector3( 0.8, 0.2, 0.35 ),
		);
		splitter.addConstraintEdge( edge );
		splitter.triangulate();

		expectTrianglesExist( splitter );

	} );

	// ---- triangleIndices are populated ----

	it( 'populates triangleIndices after triangulate()', () => {

		const base = new Triangle(
			new Vector3( 0, 0, 0 ),
			new Vector3( 1, 0, 0 ),
			new Vector3( 0, 1, 0 ),
		);

		splitter.initialize( base, 10, 11, 12 );
		splitter.triangulate();

		expect( splitter.triangleIndices ).toHaveLength( splitter.triangles.length );
		for ( let i = 0; i < splitter.triangleIndices.length; i ++ ) {

			expect( splitter.triangleIndices[ i ] ).toBeDefined();
			expect( splitter.triangleIndices[ i ].length ).toBe( 3 );

		}

	} );

	// ---- Many edges stress test ----

	it( 'handles 6 constraint edges subdividing a triangle into many pieces', () => {

		const base = new Triangle(
			new Vector3( 0, 0, 0 ),
			new Vector3( 1, 0, 0 ),
			new Vector3( 0, 1, 0 ),
		);

		splitter.initialize( base, 0, 1, 2 );

		// Add multiple parallel cuts
		for ( let i = 1; i <= 6; i ++ ) {

			const x = i / 8;
			splitter.addConstraintEdge(
				new Line3( new Vector3( x, 0, 0 ), new Vector3( x, 1 - x, 0 ) ),
			);

		}

		splitter.triangulate();

		// Should produce many small triangles
		expectTrianglesExist( splitter );
		expect( splitter.triangles.length ).toBeGreaterThanOrEqual( 6 );

	} );

} );
