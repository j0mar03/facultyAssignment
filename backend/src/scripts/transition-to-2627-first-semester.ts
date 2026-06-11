import { AppDataSource } from '../config/database';
import { Course } from '../entities/Course';
import { Section } from '../entities/Section';

/**
 * Transition script to clone Courses and Sections from 2025-2026 First Semester
 * to 2026-2027 First Semester.
 */
async function transitionTo2627FirstSemester() {
  console.log('🚀 Starting Academic Year Transition: 2025-2026 -> 2026-2027 (First Semester)');

  try {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
      console.log('✅ Database connection established');
    }

    const courseRepo = AppDataSource.getRepository(Course);
    const sectionRepo = AppDataSource.getRepository(Section);

    const sourceYear = '2025-2026';
    const sourceSemester = 'First';
    const targetYear = '2026-2027';
    const targetSemester = 'First';

    // 1. Fetch source courses
    const sourceCourses = await courseRepo.find({
      where: {
        academicYear: sourceYear,
        semester: sourceSemester,
        isActive: true
      }
    });

    console.log(`🔍 Found ${sourceCourses.length} courses in ${sourceYear} ${sourceSemester}`);

    if (sourceCourses.length === 0) {
      console.log('⚠️ No courses found to transition. Exiting.');
      return;
    }

    let coursesCreated = 0;
    let coursesSkipped = 0;
    let sectionsCreated = 0;
    let sectionsSkipped = 0;

    // Map to track source Course ID -> target Course ID
    const courseIdMap = new Map<string, string>();

    for (const srcCourse of sourceCourses) {
      // Check if course already exists in target year
      let targetCourse = await courseRepo.findOne({
        where: {
          code: srcCourse.code,
          academicYear: targetYear,
          semester: targetSemester,
          isActive: true
        }
      });

      if (!targetCourse) {
        // Create new course based on source
        const newCourse = courseRepo.create({
          ...srcCourse,
          id: undefined, // Let DB generate new UUID
          academicYear: targetYear,
          semester: targetSemester,
          createdAt: undefined,
          updatedAt: undefined,
          enrolledStudents: 0, // Reset enrollment
          assignments: [],
          sections: []
        });

        targetCourse = await courseRepo.save(newCourse);
        coursesCreated++;
        console.log(`✅ Created Course: ${targetCourse.code} - ${targetCourse.name}`);
      } else {
        coursesSkipped++;
        console.log(`⏭️  Course already exists: ${targetCourse.code}`);
      }

      courseIdMap.set(srcCourse.id, targetCourse.id);

      // 2. Fetch sections for this specific source course
      const sourceSections = await sectionRepo.find({
        where: {
          courseId: srcCourse.id,
          academicYear: sourceYear,
          semester: sourceSemester,
          isActive: true
        }
      });

      for (const srcSection of sourceSections) {
        // Check if section already exists in target
        const existingSection = await sectionRepo.findOne({
          where: {
            sectionCode: srcSection.sectionCode,
            courseId: targetCourse.id,
            academicYear: targetYear,
            semester: targetSemester,
            isActive: true
          }
        });

        if (!existingSection) {
          // Create new section based on source
          const newSection = sectionRepo.create({
            ...srcSection,
            id: undefined,
            courseId: targetCourse.id,
            facultyId: undefined, // Do not clone faculty assignments
            status: 'Planning',   // Reset status to Planning
            academicYear: targetYear,
            semester: targetSemester,
            enrolledStudents: 0,  // Reset enrollment
            createdAt: undefined,
            updatedAt: undefined,
            faculty: undefined,
            assignments: [],
            notes: `Cloned from ${sourceYear} ${sourceSemester}`
          });

          await sectionRepo.save(newSection);
          sectionsCreated++;
          console.log(`   + Section Created: ${newSection.sectionCode}`);
        } else {
          sectionsSkipped++;
        }
      }
    }

    console.log('\n✨ Transition Summary:');
    console.log(`------------------------`);
    console.log(`Courses Created: ${coursesCreated}`);
    console.log(`Courses Skipped: ${coursesSkipped}`);
    console.log(`Sections Created: ${sectionsCreated}`);
    console.log(`Sections Skipped: ${sectionsSkipped}`);
    console.log(`------------------------`);
    console.log('✅ Transition completed successfully!');

  } catch (error) {
    console.error('❌ Transition failed:', error);
  } finally {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  }
}

// Execute the script
transitionTo2627FirstSemester();
