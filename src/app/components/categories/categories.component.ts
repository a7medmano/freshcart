import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';

import { GetCategoryService } from 'src/app/services/get-category.service';

@Component({
    selector: 'categories',
    imports: [],
    templateUrl: './categories.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./categories.component.scss']
})
export class CategoriesComponent implements OnInit {
  constructor(private _GetCategoryService: GetCategoryService) {}

  allCategoriesResponse: any[] = [];
  subCategory: any;
  loading = true;
  failed = false;

  ngOnInit(): void {
    this._GetCategoryService.getAllCategories().subscribe({
      next: (response) => {
        this.allCategoriesResponse = response?.data ?? [];
        this.loading = false;
      },
      error: () => {
        this.failed = true;
        this.loading = false;
      },
    });
  }

  getSubCatDetails(subCatID: string, subCatName: string): void {
    this._GetCategoryService.getSubCategory(subCatID).subscribe({
      next: (response) => {
        this.subCategory = response.data;
        this.subCategory.mainName = subCatName; // display name for the subcategory
      },
    });
  }
}
